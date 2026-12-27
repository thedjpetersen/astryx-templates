var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * The history of one document, with a real diff.
 *
 * Frame: Layout height="fill". A header with the document and Restore. Below
 * it: the version on the page, under a toolbar that says whose it is and what
 * it is compared with | 344px timeline.
 *
 * Every version is stored as text and every change is computed: the word diff
 * on the page, the counts in the timeline, the sections a version touched and
 * the length chart all come from the same function. Nothing is hand-marked.
 *
 * Interaction contract:
 *   timeline    picks a version; the length chart does the same
 *   compare     with the version before it, or with today to see what a
 *               restore would do
 *   view        inline, side by side, or clean
 *   up / down   steps through the changes, and the ticks on the right edge
 *               show where they are
 *   paragraph   when compared with today, one paragraph can come back alone
 *   restore     never overwrites: it adds a version on top, and can be undone
 *   name        naming a version keeps it in the short list
 *
 * Responsive contract:
 *   >=1080px  page | timeline
 *   <1080px   page only; the timeline opens in a sheet from the toolbar,
 *             side by side gives way to inline, Restore docks to the bottom
 *
 * Container policy: the timeline is rows on a rail, the page has no card.
 * Fixture policy: fixed text and dates, "today" is Thursday 2 July 2026.
 */

import {useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import * as stylex from '@stylexjs/stylex';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  HistoryIcon,
  PencilIcon,
  Undo2Icon,
} from 'lucide-react';

// ============= PEOPLE =============

type Tone = 'purple' | 'teal' | 'pink' | 'orange';

const PEOPLE = {
  priya: {name: 'Priya Raman', tone: 'purple'},
  marcus: {name: 'Marcus Webb', tone: 'teal'},
  sofia: {name: 'Sofia Ortiz', tone: 'pink'},
  jonah: {name: 'Jonah Fields', tone: 'orange'},
} satisfies Record<string, {name: string; tone: Tone}>;

type PersonId = keyof typeof PEOPLE;

// ============= VERSIONS =============

type Kind = 'title' | 'h' | 'p' | 'li';

interface Block {
  id: string;
  kind: Kind;
  text: string;
}

interface Version {
  id: string;
  day: string;
  time: string;
  who: PersonId[];
  name?: string;
  isRestored?: boolean;
  blocks: Block[];
}

/** What one save changed. Applied in order to build the full text of each version. */
interface Save {
  day: string;
  time: string;
  who: PersonId[];
  name?: string;
  set?: Record<string, string>;
  add?: Array<[after: string, block: Block]>;
  drop?: string[];
}

const FIRST: Block[] = [
  {id: 't', kind: 'title', text: 'Launching Atlas this summer'},
  {id: 'intro', kind: 'p', text: 'Atlas lets field crews open and edit survey maps where there is no signal. This plan covers the rollout.'},
  {id: 'h-ship', kind: 'h', text: 'What we are shipping'},
  {id: 'ship1', kind: 'p', text: 'Offline maps is the headline. We believe this will be a game changer for crews.'},
  {id: 'h-roll', kind: 'h', text: 'Rollout'},
  {id: 'roll1', kind: 'li', text: 'July: a pilot in Oslo.'},
  {id: 'roll3', kind: 'li', text: 'August: everyone.'},
];

const SAVES: Save[] = [
  {day: 'Wednesday 24 June', time: '09:10', who: ['priya'], name: 'Outline'},
  {
    day: 'Wednesday 24 June',
    time: '11:35',
    who: ['priya'],
    set: {
      ship1:
        'Offline maps is the headline. A crew downloads a work area once and keeps working underground or off grid. We believe this will be a game changer for crews.',
    },
    add: [['ship1', {id: 'ship2', kind: 'p', text: 'The contractor portal is out of scope.'}]],
  },
  {
    day: 'Wednesday 24 June',
    time: '16:20',
    who: ['marcus'],
    set: {
      ship1:
        'Offline maps is the headline. A crew downloads a work area once, keeps working underground or off grid, and Atlas merges the edits when the tablet reconnects. We believe this will be a game changer for crews.',
    },
  },
  {
    day: 'Friday 26 June',
    time: '10:02',
    who: ['sofia'],
    set: {
      roll1: 'July: a pilot with 40 crews in Oslo and Bergen.',
      ship2: 'Two things are out of scope: importing drone imagery and the contractor portal.',
    },
  },
  {
    day: 'Friday 26 June',
    time: '14:48',
    who: ['jonah'],
    add: [
      ['roll3', {id: 'h-risk', kind: 'h', text: 'Risks'}],
      ['h-risk', {id: 'risk1', kind: 'p', text: 'The largest risk is storage on older tablets, because a full work area takes 1.8 GB.'}],
    ],
  },
  {
    day: 'Friday 26 June',
    time: '17:30',
    who: ['priya'],
    name: 'Sent to the leads',
    set: {
      t: 'Launching Atlas to every field crew this summer',
      intro:
        'Atlas lets field crews open, edit and share survey maps where there is no signal. This plan covers the rollout and what could go wrong.',
    },
  },
  {
    day: 'Tuesday 30 June',
    time: '09:15',
    who: ['marcus'],
    set: {roll3: 'September: everyone.'},
    add: [['roll1', {id: 'roll2', kind: 'li', text: 'August: 600 Nordic crews.'}]],
  },
  {
    day: 'Tuesday 30 June',
    time: '11:40',
    who: ['marcus', 'jonah'],
    set: {
      risk1:
        'The largest risk is storage on older tablets, because a full work area takes 1.8 GB. We will ask crews to delete photos first.',
    },
  },
  {
    day: 'Tuesday 30 June',
    time: '16:42',
    who: ['priya', 'jonah'],
    name: 'After the risk review',
    set: {
      t: 'Launching Atlas to every field crew by September',
      intro:
        'Atlas lets field crews open, edit and share survey maps where there is no signal. This plan covers the three rollout stages, what has to be true before each one, and who can stop the launch.',
      ship1:
        'Offline maps is the headline. A crew downloads a work area once, keeps working underground or off grid, and Atlas merges the edits when the tablet reconnects. In the spring pilot, crews lost no edits across 412 offline shifts.',
      roll1: '13 July: 40 crews in Oslo and Bergen, until a week passes with no lost edits.',
      roll2: '10 August: 600 Nordic crews, until maps sync in under 20 seconds.',
      roll3: '8 September: everyone, all 4,100 crews.',
      risk1:
        'The largest risk is storage on older tablets. A full work area takes 1.8 GB, and one in nine tablets in the fleet has less than 4 GB free.',
    },
    add: [
      ['risk1', {id: 'risk2', kind: 'p', text: 'If two crews edit the same boundary while offline, the later edit wins.'}],
      ['risk2', {id: 'h-stop', kind: 'h', text: 'Who can stop the launch'}],
      [
        'h-stop',
        {
          id: 'stop1',
          kind: 'p',
          text: 'Any of the three leads can pause a stage without a meeting. The pause takes effect within ten minutes and is posted to the launch channel.',
        },
      ],
    ],
  },
  {
    day: 'Wednesday 1 July',
    time: '10:20',
    who: ['sofia'],
    set: {
      risk2:
        'If two crews edit the same boundary while offline, the later edit wins. The earlier one stays in the map history for 90 days.',
    },
  },
  {
    day: 'Wednesday 1 July',
    time: '15:05',
    who: ['priya'],
    set: {
      ship2:
        'Two things are out of scope: importing drone imagery and the contractor portal. Both return in the plan for the fourth quarter.',
    },
    add: [
      [
        'stop1',
        {
          id: 'stop2',
          kind: 'p',
          text: 'We pause at once if a crew loses an edit, if sync fails for more than 1% of tablets in an hour, or if a safety report names Atlas.',
        },
      ],
    ],
  },
  {
    day: 'Today',
    time: '12:20',
    who: ['priya', 'marcus'],
    set: {
      ship1:
        'Offline maps is the headline. A crew downloads a work area once, keeps working underground or off grid, and Atlas merges the edits when the tablet reconnects.',
      risk1:
        'The largest risk is storage on older tablets. A full work area takes 1.8 GB, and one in nine tablets has less than 4 GB free, so those crews get a 600 MB download without contour lines.',
    },
  },
];

function insertAfter(blocks: Block[], after: string, block: Block) {
  const at = blocks.findIndex(entry => entry.id === after);
  return [...blocks.slice(0, at + 1), block, ...blocks.slice(at + 1)];
}

function buildVersions(): Version[] {
  const out: Version[] = [];
  let blocks = FIRST;
  SAVES.forEach((save, i) => {
    blocks = blocks
      .filter(block => !save.drop?.includes(block.id))
      .map(block => (save.set?.[block.id] ? {...block, text: save.set[block.id]} : block));
    for (const [after, block] of save.add ?? []) blocks = insertAfter(blocks, after, block);
    out.push({id: \`v\${i + 1}\`, day: save.day, time: save.time, who: save.who, name: save.name, blocks});
  });
  return out.reverse();
}

/** Newest first. */
const VERSIONS = buildVersions();
const YOU: PersonId = 'priya';

// ============= THE DIFF =============

type Op = 'same' | 'ins' | 'del';
interface Piece {
  op: Op;
  text: string;
  /** Shared words as they stood before, when only the spacing differs. */
  was?: string;
}
interface DiffBlock {
  id: string;
  kind: Kind;
  pieces: Piece[];
  isChanged: boolean;
}

const countWords = (text: string) => (text.match(/[^\\s.,:;]\\S*/g) ?? []).length;
/** Words and punctuation apart, so a new comma does not mark its word. */
const TOKEN = /(?:\\d[\\d.,]*\\d|[^\\s.,:;]+|[.,:;])\\s*/g;
const totalWords = (blocks: Block[]) => blocks.reduce((sum, block) => sum + countWords(block.text), 0);

/** Word diff by longest common subsequence. */
function diffWords(before: string, after: string): Piece[] {
  const a = before.match(TOKEN) ?? [];
  const b = after.match(TOKEN) ?? [];
  const key = (word: string) => word.trim();
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = key(a[i]) === key(b[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const steps: Piece[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && key(a[i]) === key(b[j])) {
      steps.push({op: 'same', text: b[j], was: a[i]});
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) {
      steps.push({op: 'del', text: a[i++]});
    } else {
      steps.push({op: 'ins', text: b[j++]});
    }
  }
  return gather(steps);
}

/**
 * Joins neighbours. A lone shared word inside a rewritten phrase is folded into
 * the change, so a new sentence reads as one instead of as confetti.
 */
function gather(steps: Piece[]): Piece[] {
  const out: Piece[] = [];
  let del = '';
  let ins = '';
  const flush = () => {
    if (del) out.push({op: 'del', text: del});
    if (ins) out.push({op: 'ins', text: ins});
    del = '';
    ins = '';
  };
  steps.forEach((step, at) => {
    if (step.op === 'del') del += step.text;
    else if (step.op === 'ins') ins += step.text;
    else {
      let ahead = '';
      for (let k = at + 1; k < steps.length && steps[k].op !== 'same'; k++) ahead += steps[k].text;
      if ((del || ins) && ahead && countWords(del + ins + ahead) >= 6) {
        del += step.was ?? step.text;
        ins += step.text;
        return;
      }
      flush();
      const last = out[out.length - 1];
      if (last?.op === 'same') {
        last.text += step.text;
        last.was = (last.was ?? '') + (step.was ?? step.text);
      } else out.push({op: 'same', text: step.text, was: step.was});
    }
  });
  flush();
  return out;
}

/** Lines blocks up by id, keeping removed ones where they used to be. */
function diffDocs(before: Block[], after: Block[]): DiffBlock[] {
  const order = after.map(block => block.id);
  before.forEach((block, i) => {
    if (order.includes(block.id)) return;
    const prev = before.slice(0, i).reverse().find(entry => order.includes(entry.id));
    order.splice(prev ? order.indexOf(prev.id) + 1 : 0, 0, block.id);
  });
  return order.map(id => {
    const was = before.find(block => block.id === id);
    const is = after.find(block => block.id === id);
    const pieces = diffWords(was?.text ?? '', is?.text ?? '');
    return {id, kind: (is ?? was)!.kind, pieces, isChanged: pieces.some(piece => piece.op !== 'same')};
  });
}

function tally(diff: DiffBlock[]) {
  const sum = (op: Op) =>
    diff.reduce((n, block) => n + block.pieces.filter(p => p.op === op).reduce((m, p) => m + countWords(p.text), 0), 0);
  return {added: sum('ins'), removed: sum('del')};
}

/** "Risks and Rollout", read off the headings above the changed blocks. */
function touched(diff: DiffBlock[]) {
  const names: string[] = [];
  let heading = 'Summary';
  for (const block of diff) {
    if (block.kind === 'title') heading = 'Title';
    if (block.kind === 'h') heading = block.pieces.map(piece => piece.text).join('');
    const label = block.id === 'intro' ? 'Summary' : heading;
    if (block.isChanged && !names.includes(label)) names.push(label);
  }
  if (names.length === 0) return 'No changes';
  const both = names.join(' and ');
  return names.length <= 2 && both.length <= 30 ? both : \`\${names[0]} and \${names.length - 1} more\`;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0B6A78, #7FD4E1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #05262C)',
  '--color-text-accent': 'light-dark(#0B6A78, #7FD4E1)',
  '--color-icon-accent': 'light-dark(#0B6A78, #7FD4E1)',
  '--vh-soft': 'light-dark(rgba(11, 106, 120, 0.09), rgba(127, 212, 225, 0.13))',
  '--vh-area': 'light-dark(#CFE5E8, #1E3D43)',
  '--vh-rail': 'light-dark(#C3CDD6, #45494F)',
  '--vh-ins': 'light-dark(#0A5F34, #8FE3B1)',
  '--vh-ins-bg': 'light-dark(#D8F3E1, #17392A)',
  '--vh-ins-tick': 'light-dark(#2FA468, #4DBB82)',
  '--vh-del': 'light-dark(#A3243B, #FFA9B5)',
  '--vh-del-bg': 'light-dark(#FCE2E6, #46212A)',
  '--vh-del-tick': 'light-dark(#D9566B, #D9566B)',
} as CSSProperties;

const STACKED = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

const s = stylex.create({
  page: {
    position: 'relative',
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 'var(--spacing-4)'},
  title: {display: 'grid', gridTemplateColumns: '30px minmax(0, 1fr)', alignItems: 'center', columnGap: 'var(--spacing-3)'},
  sub: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  headerEnd: {display: 'flex', gap: 8},
  // ---- main ----
  main: {position: 'relative', display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr)', height: '100%', backgroundColor: 'var(--color-background-surface)'},
  bar: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto auto', [STACKED]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 60,
    boxSizing: 'border-box',
    paddingBlock: 10,
    paddingInline: {default: 24, [PHONE]: 16},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  which: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  whichText: {minWidth: 0},
  whichName: {display: 'flex', alignItems: 'center', gap: 2, fontWeight: 600, fontSize: 15, lineHeight: '22px', minWidth: 0},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  whichPick: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) 20px',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 44,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
  },
  nameField: {width: 260, maxWidth: '100%'},
  legend: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingBlockEnd: 28,
    fontSize: 14,
    color: 'var(--color-text-secondary)',
  },
  count: {paddingInline: 8, borderRadius: 6, lineHeight: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  countIns: {backgroundColor: 'var(--vh-ins-bg)', color: 'var(--vh-ins)'},
  countDel: {backgroundColor: 'var(--vh-del-bg)', color: 'var(--vh-del)'},
  steps: {display: 'inline-flex', alignItems: 'center', marginInlineStart: 'auto', fontVariantNumeric: 'tabular-nums'},
  // ---- the text ----
  view: {position: 'relative', minHeight: 0},
  scroller: {height: '100%', overflowY: 'auto', scrollbarWidth: 'none'},
  text: {
    maxWidth: 664,
    marginInline: 'auto',
    paddingInline: {default: 40, [PHONE]: 20},
    paddingBlockStart: {default: 32, [PHONE]: 20},
    paddingBlockEnd: {default: 120, [STACKED]: 140},
  },
  textWide: {maxWidth: 1040},
  row: {position: 'relative'},
  rowWithAction: {paddingInlineEnd: {default: 0, [STACKED]: 32}},
  pair: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: 56},
  pairHead: {paddingBlockEnd: 10, marginBlockEnd: 20, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)', fontWeight: 600},
  tTitle: {color: 'inherit', margin: 0, marginBlockEnd: 20, fontFamily: SERIF, fontSize: {default: 34, [PHONE]: 29}, lineHeight: {default: '42px', [PHONE]: '36px'}, fontWeight: 700, letterSpacing: '-0.014em'},
  tTitleSmall: {fontSize: 26, lineHeight: '33px'},
  tH: {color: 'inherit', margin: 0, marginBlockStart: 28, marginBlockEnd: 6, fontFamily: SERIF, fontSize: 21, lineHeight: '28px', fontWeight: 700},
  tP: {color: 'inherit', margin: 0, marginBlockEnd: 14, fontFamily: SERIF, fontSize: 17, lineHeight: '29px', textWrap: 'pretty'},
  tLi: {position: 'relative', color: 'inherit', margin: 0, marginBlockEnd: 6, paddingInlineStart: 22, fontFamily: SERIF, fontSize: 17, lineHeight: '29px'},
  tSmall: {fontSize: 15.5, lineHeight: '26px'},
  bullet: {position: 'absolute', insetInlineStart: 5, top: 12, width: 6, height: 6, borderRadius: 3, backgroundColor: 'var(--color-text-secondary)'},
  ins: {backgroundColor: 'var(--vh-ins-bg)', color: 'var(--vh-ins)', textDecorationLine: 'none', borderRadius: 3, paddingBlock: 2, boxDecorationBreak: 'clone'},
  del: {backgroundColor: 'var(--vh-del-bg)', color: 'var(--vh-del)', textDecorationLine: 'line-through', textDecorationThickness: 1.5, borderRadius: 3, paddingBlock: 2, boxDecorationBreak: 'clone'},
  focus: {outline: '2px solid var(--color-accent)', outlineOffset: 2},
  bring: {position: 'absolute', insetInlineStart: {default: -40, [STACKED]: 'auto'}, insetInlineEnd: {default: 'auto', [STACKED]: -8}, top: 0},
  // ---- change ticks ----
  ticks: {position: 'absolute', insetInlineEnd: 0, insetBlock: 0, width: 14, borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  thumb: {position: 'absolute', insetInline: 0, backgroundColor: 'var(--color-overlay-pressed)'},
  tick: {position: 'absolute', minHeight: 3, borderRadius: 2, borderWidth: 0, padding: 0, cursor: 'pointer'},
  tickIns: {insetInlineStart: 7, insetInlineEnd: 2, backgroundColor: 'var(--vh-ins-tick)'},
  tickDel: {insetInlineStart: 2, insetInlineEnd: 7, backgroundColor: 'var(--vh-del-tick)'},
  // ---- timeline ----
  rail: {display: 'grid', gap: 20},
  chart: {position: 'relative', display: 'block', width: '100%', height: 104, overflow: 'visible'},
  chartHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBlockEnd: 4},
  strong: {fontWeight: 600},
  chartHit: {cursor: 'pointer'},
  day: {margin: 0, paddingBlockStart: 6, paddingBlockEnd: 4, paddingInlineStart: 34, fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)'},
  entry: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr) auto',
    width: '100%',
    paddingBlock: 9,
    paddingInlineStart: 0,
    paddingInlineEnd: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  entryOn: {backgroundColor: 'var(--vh-soft)'},
  line: {position: 'absolute', insetInlineStart: 16, top: 0, bottom: 0, width: 2, backgroundColor: 'var(--vh-rail)'},
  lineFirst: {top: 18},
  lineLast: {bottom: 'auto', height: 18},
  node: {position: 'relative', justifySelf: 'center', marginBlockStart: 5, width: 10, height: 10, boxSizing: 'border-box', borderRadius: 5, backgroundColor: 'var(--color-background-body)', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--vh-rail)'},
  nodeNamed: {width: 14, height: 14, borderRadius: 7, marginBlockStart: 3, backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  nodeOn: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 4px var(--vh-soft)'},
  nodeBack: {display: 'grid', placeItems: 'center', width: 20, height: 20, borderRadius: 10, marginBlockStart: 0, color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', borderWidth: 0},
  entryMeta: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  delta: {display: 'grid', justifyItems: 'end', alignContent: 'start', gap: 5, paddingBlockStart: 1, fontSize: 13, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  deltaIns: {color: 'var(--vh-ins)'},
  deltaDel: {color: 'var(--vh-del)', marginInlineStart: 6},
  meter: {display: 'flex', justifyContent: 'flex-end', gap: 1, height: 4, width: 64},
  meterIns: {borderRadius: 2, backgroundColor: 'var(--vh-ins-tick)'},
  meterDel: {borderRadius: 2, backgroundColor: 'var(--vh-del-tick)'},
  faces: {display: 'inline-flex'},
  face: {display: 'grid', placeItems: 'center', borderRadius: '50%', fontWeight: 600, letterSpacing: '-0.01em', boxShadow: '0 0 0 1.5px var(--color-background-body)'},
  faceNext: {marginInlineStart: -3},
  // ---- floating ----
  snack: {
    position: 'absolute',
    zIndex: 10,
    insetInlineStart: {default: 'calc(50% - 172px)', [STACKED]: '50%'},
    bottom: {default: 24, [STACKED]: 92},
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 44,
    paddingInlineStart: 18,
    paddingInlineEnd: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    whiteSpace: 'nowrap',
  },
  snackUndo: {height: 32, paddingInline: 14, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'rgba(128, 128, 128, 0.35)', color: 'inherit', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', outline: RING},
  dock: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    display: 'grid',
    padding: 12,
    paddingBlockEnd: 'max(12px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  sheet: {paddingBlockEnd: 24},
});

// ============= SMALL PIECES =============

function Faces({who, size = 20}: {who: PersonId[]; size?: number}) {
  return (
    <span {...stylex.props(s.faces)}>
      {who.map((id, i) => {
        const {name, tone} = PEOPLE[id];
        const [first, last] = name.split(' ');
        return (
          <span
            key={id}
            role="img"
            aria-label={name}
            {...stylex.props(s.face, i > 0 && s.faceNext)}
            style={{
              width: size,
              height: size,
              fontSize: Math.round(size * 0.4),
              background: \`linear-gradient(var(--color-background-\${tone}), var(--color-background-\${tone})), var(--color-background-surface)\`,
              color: \`var(--color-text-\${tone})\`,
            }}>
            {first[0] + last[0]}
          </span>
        );
      })}
    </span>
  );
}

function DocMark() {
  return (
    <svg viewBox="0 0 30 32" width="28" height="30" aria-hidden>
      <path d="M9 4h10l6 6v14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="var(--color-accent)" opacity="0.35" transform="translate(4 -3)" />
      <path d="M4 5h12l7 7v15a3.5 3.5 0 0 1-3.5 3.5H4A3.5 3.5 0 0 1 .5 27V8.500A3.5 3.5 0 0 1 4 5z" fill="var(--color-accent)" />
      <path d="M11.7 13v6l4 2.6" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.2 15.2a7.2 7.2 0 1 1-.6 4.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const joinNames = (who: PersonId[]) => who.map(id => PEOPLE[id].name).join(' and ');
const stamp = (version: Version) => (version.day === 'Today' ? \`Today, \${version.time}\` : \`\${version.day.replace(/^\\w+ /, '')}, \${version.time}\`);

/** Length of the document at each version. Clicking a point selects it. */
function LengthChart({versions, selected, onPick}: {versions: Version[]; selected: string; onPick: (id: string) => void}) {
  const oldestFirst = [...versions].reverse();
  const lengths = oldestFirst.map(version => totalWords(version.blocks));
  const max = Math.max(...lengths) * 1.08;
  const x = (i: number) => 6 + (i / Math.max(1, lengths.length - 1)) * 304;
  const y = (n: number) => 96 - (n / max) * 88;
  const line = lengths.map((n, i) => (i === 0 ? \`M\${x(0)} \${y(n)}\` : \`H\${x(i).toFixed(1)}V\${y(n).toFixed(1)}\`)).join('');
  const at = oldestFirst.findIndex(version => version.id === selected);
  return (
    <div>
      <div {...stylex.props(s.chartHead)}>
        <span {...stylex.props(s.strong)}>Length</span>
        <span {...stylex.props(s.sub)}>{lengths[at]} words here</span>
      </div>
      <svg viewBox="0 0 316 104" role="img" aria-label={\`The document grew from \${lengths[0]} to \${lengths[lengths.length - 1]} words\`} {...stylex.props(s.chart)}>
        <path d={\`\${line}V96H\${x(0)}Z\`} fill="var(--vh-area)" />
        <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M0 96H316" stroke="var(--vh-rail)" strokeWidth="1" />
        <path d={\`M\${x(at)} 0V96\`} stroke="var(--color-text-primary)" strokeWidth="1.5" />
        {oldestFirst.map((version, i) =>
          version.name || version.id === selected ? (
            <circle key={version.id} cx={x(i)} cy={y(lengths[i])} r={version.id === selected ? 6 : 4} fill="var(--color-accent)" stroke="var(--color-background-body)" strokeWidth="2" />
          ) : null,
        )}
        {oldestFirst.map((version, i) => (
          <rect key={version.id} x={x(i) - 14} y="0" width="28" height="104" fill="transparent" onClick={() => onPick(version.id)} {...stylex.props(s.chartHit)}>
            <title>{\`\${stamp(version)}, \${lengths[i]} words\`}</title>
          </rect>
        ))}
      </svg>
    </div>
  );
}

interface Row {
  version: Version;
  added: number;
  removed: number;
  sections: string;
}

function Timeline({rows, selected, onPick}: {rows: Row[]; selected: string; onPick: (id: string) => void}) {
  const top = Math.max(...rows.map(row => row.added + row.removed), 1);
  return (
    <div>
      {rows.map((row, i) => {
        const {version} = row;
        const isOn = version.id === selected;
        const startsDay = i === 0 || rows[i - 1].version.day !== version.day;
        const share = (n: number) => \`\${Math.max(n > 0 ? 4 : 0, Math.round((n / top) * 100))}%\`;
        return (
          <div key={version.id}>
            {startsDay && (
              <div style={{position: 'relative'}}>
                {i > 0 && <span aria-hidden {...stylex.props(s.line)} />}
                <h3 {...stylex.props(s.day)}>{version.day}</h3>
              </div>
            )}
            <button type="button" aria-current={isOn ? 'true' : undefined} onClick={() => onPick(version.id)} {...stylex.props(s.entry, isOn && s.entryOn)}>
              <span aria-hidden {...stylex.props(s.line, i === 0 && s.lineFirst, i === rows.length - 1 && s.lineLast)} />
              <span
                aria-hidden
                {...stylex.props(s.node, Boolean(version.name) && s.nodeNamed, isOn && s.nodeOn, version.isRestored && s.nodeBack)}>
                {version.isRestored && <Icon icon={Undo2Icon} size="xsm" color="inherit" />}
              </span>
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.clip, Boolean(version.name) && s.strong)} style={{display: 'block'}}>
                  {version.name ?? row.sections}
                </span>
                <span {...stylex.props(s.entryMeta)}>
                  <Faces who={version.who} size={18} />
                  {version.time}
                  {i === 0 && ', current'}
                </span>
              </span>
              <span {...stylex.props(s.delta)}>
                <span>
                  {row.added > 0 && <span {...stylex.props(s.deltaIns)}>+{row.added}</span>}
                  {row.removed > 0 && <span {...stylex.props(s.deltaDel)}>−{row.removed}</span>}
                </span>
                <span aria-hidden {...stylex.props(s.meter)}>
                  <span {...stylex.props(s.meterIns)} style={{width: share(row.added)}} />
                  <span {...stylex.props(s.meterDel)} style={{width: share(row.removed)}} />
                </span>
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

type Against = 'before' | 'current';
type View = 'inline' | 'pair' | 'clean';

interface Tick {
  top: number;
  height: number;
  op: Op;
}

export default function DocVersionHistory() {
  const isWide = useMediaQuery('(min-width: 1080px)');

  const [versions, setVersions] = useState(VERSIONS);
  const [selectedId, setSelectedId] = useState('v9');
  const [against, setAgainst] = useState<Against>('before');
  const [view, setView] = useState<View>('inline');
  const [isNamedOnly, setIsNamedOnly] = useState(false);
  const [change, setChange] = useState(-1);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [snack, setSnack] = useState<{text: string; before: Version[]; selected: string} | null>(null);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [thumb, setThumb] = useState({top: 0, height: 100});
  const nextId = useRef(1);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const at = versions.findIndex(version => version.id === selectedId);
  const selected = versions[at];
  const current = versions[0];
  const isCurrent = at === 0;
  const base = against === 'current' && !isCurrent ? current : versions[at + 1];
  const mode: View = !isWide && view === 'pair' ? 'inline' : view;

  const rows = useMemo<Row[]>(
    () =>
      versions.map((version, i) => {
        const diff = diffDocs(versions[i + 1]?.blocks ?? [], version.blocks);
        return {version, ...tally(diff), sections: i === versions.length - 1 ? 'Created' : touched(diff)};
      }),
    [versions],
  );
  const diff = useMemo(() => diffDocs(base?.blocks ?? [], selected.blocks), [base, selected]);
  const {added, removed} = tally(diff);
  // A replaced phrase is one change even though it is a removal and an addition.
  const changeCount = diff.reduce((sum, block) => {
    let n = 0;
    block.pieces.forEach((piece, i) => {
      if (piece.op !== 'same' && (i === 0 || block.pieces[i - 1].op === 'same')) n++;
    });
    return sum + n;
  }, 0);
  const shownRows = isNamedOnly ? rows.filter((row, i) => row.version.name || i === 0 || row.version.id === selectedId) : rows;
  const canBringBack = against === 'current' && !isCurrent && mode === 'inline';

  // ---- where the changes are ----
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const read = () => {
      const full = scroller.scrollHeight;
      const base_ = scroller.getBoundingClientRect().top - scroller.scrollTop;
      setTicks(
        Array.from(scroller.querySelectorAll<HTMLElement>('[data-op]')).map(el => {
          const box = el.getBoundingClientRect();
          return {top: ((box.top - base_) / full) * 100, height: (box.height / full) * 100, op: el.dataset.op as Op};
        }),
      );
      setThumb({top: (scroller.scrollTop / full) * 100, height: (scroller.clientHeight / full) * 100});
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [diff, mode]);

  useEffect(() => {
    if (change < 0) return;
    const el = scrollerRef.current?.querySelector<HTMLElement>(\`[data-change="\${change}"]\`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({block: 'center', behavior: calm ? 'auto' : 'smooth'});
  }, [change]);

  // ---- actions ----
  const pick = (id: string) => {
    setSelectedId(id);
    setChange(-1);
    setRenaming(null);
    setIsSheetOpen(false);
    scrollerRef.current?.scrollTo({top: 0});
  };
  const step = (by: number) => {
    if (changeCount) setChange((Math.max(change, by > 0 ? -1 : 0) + by + changeCount) % changeCount);
  };
  const push = (blocks: Block[], name: string, text: string) => {
    const id = \`r\${nextId.current++}\`;
    setSnack({text, before: versions, selected: selectedId});
    setVersions([{id, day: 'Today', time: '12:41', who: [YOU], name, isRestored: true, blocks}, ...versions]);
    setSelectedId(id);
    setAgainst('before');
    setChange(-1);
    scrollerRef.current?.scrollTo({top: 0});
  };
  const restore = () => push(selected.blocks, \`Restored from \${stamp(selected).replace('Today, ', '')}\`, 'Restored as a new version');
  const bringBack = (id: string) => {
    const old = selected.blocks.find(block => block.id === id);
    let blocks = current.blocks;
    if (!old) blocks = blocks.filter(block => block.id !== id);
    else if (blocks.some(block => block.id === id)) blocks = blocks.map(block => (block.id === id ? old : block));
    else {
      const before = selected.blocks.slice(0, selected.blocks.indexOf(old)).reverse();
      const prev = before.find(block => blocks.some(entry => entry.id === block.id));
      blocks = insertAfter(blocks, prev?.id ?? blocks[0].id, old);
    }
    push(blocks, 'One paragraph brought back', 'Paragraph brought back');
  };
  const saveName = () => {
    const name = renaming?.trim();
    setVersions(versions.map(version => (version.id === selectedId ? {...version, name: name || undefined} : version)));
    setRenaming(null);
  };

  // ---- text ----
  let changeIndex = -1;
  const pieces = (block: DiffBlock, hide?: Op) =>
    block.pieces.map((piece, i) => {
      const startsChange = piece.op !== 'same' && (i === 0 || block.pieces[i - 1].op === 'same');
      if (startsChange && hide !== 'del') changeIndex++;
      if (piece.op === hide) return null;
      if (piece.op === 'same' || mode === 'clean') return <span key={i}>{hide === 'ins' ? piece.was : piece.text}</span>;
      const isFocused = changeIndex === change;
      const Mark = piece.op;
      const text = piece.text.trimEnd();
      const prev = block.pieces[i - 1];
      const needsGap = !hide && prev?.op === 'del' && !/\\s$/.test(prev.text) && /^\\w/.test(text);
      return (
        <span key={i}>
          {needsGap && ' '}
          <Mark
            data-op={piece.op}
            data-change={startsChange ? changeIndex : undefined}
            {...stylex.props(piece.op === 'ins' ? s.ins : s.del, isFocused && s.focus)}>
            {text}
          </Mark>
          {text.length < piece.text.length && ' '}
        </span>
      );
    });
  const block = (entry: DiffBlock, hide?: Op) => {
    const isEmpty = hide !== undefined && entry.pieces.every(piece => piece.op === hide);
    if (isEmpty) return <div key={\`\${entry.id}\${hide}\`} />;
    const isPair = mode === 'pair';
    const text = pieces(entry, hide);
    if (entry.kind === 'title') return <h2 key={\`\${entry.id}\${hide}\`} {...stylex.props(s.tTitle, isPair && s.tTitleSmall)}>{text}</h2>;
    if (entry.kind === 'h') return <h3 key={\`\${entry.id}\${hide}\`} {...stylex.props(s.tH)}>{text}</h3>;
    if (entry.kind === 'li') {
      return (
        <div key={\`\${entry.id}\${hide}\`} role="listitem" {...stylex.props(s.tLi, isPair && s.tSmall)}>
          <span aria-hidden {...stylex.props(s.bullet)} />
          {text}
        </div>
      );
    }
    return <p key={\`\${entry.id}\${hide}\`} {...stylex.props(s.tP, isPair && s.tSmall)}>{text}</p>;
  };

  const title = selected.name ?? rows[at].sections;
  const restoreButton = (
    <Button
      label={isCurrent ? 'This is the current version' : 'Restore this version'}
      variant="primary"
      isDisabled={isCurrent}
      icon={isCurrent ? undefined : <Icon icon={Undo2Icon} size="sm" color="inherit" />}
      onClick={restore}
    />
  );
  const timeline = (
    <div {...stylex.props(s.rail)}>
      <LengthChart versions={versions} selected={selectedId} onPick={pick} />
      <Switch label="Named versions only" size="sm" labelPosition="start" labelSpacing="spread" value={isNamedOnly} onChange={setIsNamedOnly} />
      <Timeline rows={shownRows} selected={selectedId} onPick={pick} />
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <DocMark />
                <div style={{minWidth: 0}}>
                  <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '22px'}}>
                    Atlas Q3 launch plan
                  </Heading>
                  <div {...stylex.props(s.sub)}>
                    {versions.length} versions, {versions.filter(version => version.name).length} named
                  </div>
                </div>
              </div>
              {isWide && <div {...stylex.props(s.headerEnd)}>{restoreButton}</div>}
            </div>
          </LayoutHeader>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width={344} padding={3} label="Versions">
              {timeline}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.main)}>
              <div {...stylex.props(s.bar)}>
                {isWide ? (
                  <div {...stylex.props(s.which)}>
                    <Faces who={selected.who} size={32} />
                    <div {...stylex.props(s.whichText)}>
                      {renaming === null ? (
                        <>
                          <div {...stylex.props(s.whichName)}>
                            <span {...stylex.props(s.clip)}>{title}</span>
                            <IconButton
                              size="sm"
                              variant="ghost"
                              label={selected.name ? 'Rename' : 'Name this version'}
                              tooltip={selected.name ? 'Rename' : 'Name this version'}
                              icon={<Icon icon={PencilIcon} size="xsm" color="secondary" />}
                              onClick={() => setRenaming(selected.name ?? '')}
                            />
                          </div>
                          <div {...stylex.props(s.sub, s.clip)}>
                            {stamp(selected)} by {joinNames(selected.who)}
                          </div>
                        </>
                      ) : (
                        <div {...stylex.props(s.which)}>
                          <div {...stylex.props(s.nameField)}>
                            <TextInput label="Version name" isLabelHidden hasAutoFocus placeholder="Name this version" value={renaming} onChange={setRenaming} onEnter={saveName} />
                          </div>
                          <Button label="Save" variant="secondary" onClick={saveName} />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <button type="button" aria-haspopup="dialog" onClick={() => setIsSheetOpen(true)} {...stylex.props(s.whichPick)} style={{gridColumn: '1 / -1'}}>
                    <Faces who={selected.who} size={32} />
                    <span style={{minWidth: 0}}>
                      <span {...stylex.props(s.clip, s.strong)} style={{display: 'block'}}>
                        {title}
                      </span>
                      <span {...stylex.props(s.sub)}>
                        {stamp(selected)}, version {versions.length - at} of {versions.length}
                      </span>
                    </span>
                    <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                  </button>
                )}
                <SegmentedControl
                  label="Compare with"
                  value={isCurrent ? 'before' : against}
                  layout={isWide ? 'hug' : 'fill'}
                  onChange={value => {
                    setAgainst(value as Against);
                    setChange(-1);
                  }}>
                  <SegmentedControlItem value="before" label={isWide ? 'Version before' : 'Before'} isDisabled={at === versions.length - 1} />
                  <SegmentedControlItem value="current" label="Today" isDisabled={isCurrent} />
                </SegmentedControl>
                <SegmentedControl label="View" value={mode} onChange={value => setView(value as View)}>
                  <SegmentedControlItem value="inline" label={isWide ? 'Inline' : 'Changes'} />
                  {isWide && <SegmentedControlItem value="pair" label="Side by side" />}
                  <SegmentedControlItem value="clean" label="Clean" />
                </SegmentedControl>
              </div>

              <div {...stylex.props(s.view)}>
                <div
                  ref={scrollerRef}
                  tabIndex={0}
                  role="region"
                  aria-label="Document"
                  {...stylex.props(s.scroller)}
                  onScroll={event => {
                    const el = event.currentTarget;
                    setThumb({top: (el.scrollTop / el.scrollHeight) * 100, height: (el.clientHeight / el.scrollHeight) * 100});
                  }}>
                  <article {...stylex.props(s.text, mode === 'pair' && s.textWide)}>
                    {mode !== 'clean' && (
                      <div {...stylex.props(s.legend)}>
                        {added > 0 && <span {...stylex.props(s.count, s.countIns)}>+{added}</span>}
                        {removed > 0 && <span {...stylex.props(s.count, s.countDel)}>−{removed}</span>}
                        {against === 'current' && !isCurrent
                          ? 'words if you restore this'
                          : base
                            ? \`words since \${stamp(base)}\`
                            : 'words, the first version'}
                        <span {...stylex.props(s.steps)}>
                          {change >= 0 ? \`\${change + 1} of \${changeCount}\` : changeCount === 1 ? '1 change' : \`\${changeCount} changes\`}
                          <IconButton size="sm" variant="ghost" label="Previous change" isDisabled={!changeCount} icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={() => step(-1)} />
                          <IconButton size="sm" variant="ghost" label="Next change" isDisabled={!changeCount} icon={<Icon icon={ArrowDownIcon} size="sm" />} onClick={() => step(1)} />
                        </span>
                      </div>
                    )}
                    {mode === 'pair' && (
                      <div {...stylex.props(s.pair)}>
                        <div {...stylex.props(s.pairHead)}>{base ? stamp(base) : 'Nothing before this'}</div>
                        <div {...stylex.props(s.pairHead)}>{stamp(selected)}</div>
                      </div>
                    )}
                    {diff.map(entry => {
                      if (mode === 'pair') {
                        return (
                          <div key={entry.id} {...stylex.props(s.pair)}>
                            {block(entry, 'ins')}
                            {block(entry, 'del')}
                          </div>
                        );
                      }
                      return (
                        <div key={entry.id} {...stylex.props(s.row, canBringBack && s.rowWithAction)}>
                          {block(entry, mode === 'clean' ? 'del' : undefined)}
                          {canBringBack && entry.isChanged && (
                            <span {...stylex.props(s.bring)}>
                              <IconButton
                                size="sm"
                                variant="ghost"
                                label="Bring back only this paragraph"
                                tooltip="Bring back only this paragraph"
                                icon={<Icon icon={Undo2Icon} size="sm" color="accent" />}
                                onClick={() => bringBack(entry.id)}
                              />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </article>
                </div>
                {isWide && (
                  <div aria-hidden {...stylex.props(s.ticks)}>
                    {thumb.height < 100 && <span {...stylex.props(s.thumb)} style={{top: \`\${thumb.top}%\`, height: \`\${thumb.height}%\`}} />}
                    {ticks.map((tick, i) => (
                      <span
                        key={i}
                        onClick={() => {
                          const el = scrollerRef.current;
                          el?.scrollTo({top: (tick.top / 100) * el.scrollHeight - el.clientHeight / 3});
                        }}
                        {...stylex.props(s.tick, tick.op === 'ins' ? s.tickIns : s.tickDel)}
                        style={{top: \`\${tick.top}%\`, height: \`\${tick.height}%\`}}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />

      {snack && (
        <div role="status" {...stylex.props(s.snack)}>
          <Icon icon={HistoryIcon} size="sm" color="inherit" />
          {snack.text}
          <button
            type="button"
            onClick={() => {
              setVersions(snack.before);
              setSelectedId(snack.selected);
              setSnack(null);
            }}
            {...stylex.props(s.snackUndo)}>
            Undo
          </button>
        </div>
      )}
      {!isWide && <div {...stylex.props(s.dock)}>{restoreButton}</div>}
      {!isWide && (
        <BottomSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} label="Versions" height="tall" padding={3}>
          <div style={PALETTE} {...stylex.props(s.sheet)}>
            {timeline}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
`;export{e as default};