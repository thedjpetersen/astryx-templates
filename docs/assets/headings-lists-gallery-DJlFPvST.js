var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Headings & Lists Gallery: a type sheet for every heading, then the page
 * headings, section headings, lists and detail lists that are made from them.
 *
 * Frame: LayoutHeader (name, links to the five sheets) | LayoutContent: one
 * 1120 column. Each sheet has a 208 column with its name and settings that
 * stays in view while the specimen beside it scrolls past.
 *
 * Everything is about one play, and the task list is shared: mark a task done
 * in the lists and the counts and filters in the section headings change too.
 * On the type sheet the lines are measured from the rendered letters.
 *
 * Responsive contract:
 * - >=900px: settings beside the specimen.
 * - <900px: settings above it.
 * - <=600px: list rows drop their second column; type sizes stay true and long
 *   words are cut with an ellipsis.
 *
 * Container policy: each specimen is one sheet of paper. No cards inside it.
 *
 * Color policy: tokens for chrome. One curtain red, for the mark and the
 * letter lines.
 *
 * Fixture policy: one theater company. No clocks, randomness, or network assets.
 */

import {useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, type HeadingLevel, type HeadingType} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {List, ListItem, type ListDensity} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon, Trash2Icon} from 'lucide-react';

// ============= FIXTURES =============

type TaskState = 'todo' | 'doing' | 'done';

interface Task {
  id: string;
  title: string;
  who: string;
  due: string;
  state: TaskState;
}

const START_TASKS: Task[] = [
  {id: 't1', title: 'Paint the harbor backdrop', who: 'Ines Faria', due: 'Tuesday', state: 'doing'},
  {id: 't2', title: 'Rent two fog machines', who: 'Kofi Mensah', due: 'Wednesday', state: 'todo'},
  {id: 't3', title: 'Fix the squeaky trapdoor', who: 'Ines Faria', due: 'Thursday', state: 'todo'},
  {id: 't4', title: 'Print 400 programs', who: 'Maren Dahl', due: 'Thursday', state: 'done'},
  {id: 't5', title: "Sew the captain's coat", who: 'Tove Strand', due: 'Friday', state: 'doing'},
  {id: 't6', title: 'Focus the lights', who: 'Kofi Mensah', due: 'Friday', state: 'todo'},
];

const PEOPLE = [
  {name: 'Anders Holm', role: 'The captain'},
  {name: 'Astrid Lie', role: 'Director'},
  {name: 'Birgit Moe', role: 'Stage manager'},
  {name: 'Ines Faria', role: 'Sets'},
  {name: 'Kofi Mensah', role: 'Lights'},
  {name: 'Maren Dahl', role: 'Front of house'},
  {name: 'Mikkel Berg', role: 'The sailor'},
  {name: 'Tove Strand', role: 'Costumes'},
];

const SCENES = [
  {name: 'The harbor at night', minutes: 12},
  {name: 'A ticket for one', minutes: 9},
  {name: 'Ice on the deck', minutes: 17},
  {name: 'What the captain knew', minutes: 14},
  {name: 'Lights on the far shore', minutes: 21},
];

const STATE_NAMES: Record<TaskState, string> = {todo: 'To do', doing: 'Started', done: 'Done'};
const NEXT_STATE: Record<TaskState, TaskState> = {todo: 'doing', doing: 'done', done: 'todo'};

const SHEETS = [
  {id: 'type', name: 'Sizes'},
  {id: 'page', name: 'Page headings'},
  {id: 'section', name: 'Section headings'},
  {id: 'lists', name: 'Lists'},
  {id: 'details', name: 'Details'},
];

// ============= STYLES =============

const PALETTE = {
  '--hl-red': 'light-dark(#B4232F, #FF8E8E)',
  '--hl-line': 'light-dark(rgba(180, 35, 47, 0.42), rgba(255, 142, 142, 0.45))',
  '--color-background-body': 'light-dark(#F3F1EE, #131212)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1C1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D1C1B)',
  '--color-border': 'light-dark(#DEDAD4, #35322F)',
  '--color-text-secondary': 'light-dark(#66615A, #ABA59B)',
  '--color-neutral': 'light-dark(rgba(70, 58, 34, 0.1), rgba(255, 246, 228, 0.16))',
  '--color-background-muted': 'light-dark(rgba(70, 58, 34, 0.06), rgba(255, 246, 228, 0.07))',
  '--color-border-emphasized': 'light-dark(#CFCAC0, #4C4841)',
  '--color-track': 'light-dark(#D6D1C6, #514D45)',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const STACKED = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 600px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, rowGap: 8, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11},
  titleText: {fontSize: 16, lineHeight: '22px'},
  jumps: {display: 'flex', gap: 2, maxWidth: '100%', overflowX: 'auto', marginInline: {default: 0, [STACKED]: -10}},
  jump: {
    flexShrink: 0,
    height: 32,
    paddingInline: 11,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },

  column: {maxWidth: 1120, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 12}, paddingBlockEnd: 72},
  sheet: {display: 'grid', gridTemplateColumns: {default: '208px minmax(0, 1fr)', [STACKED]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 14, alignItems: 'start', paddingBlockStart: {default: 40, [PHONE]: 28}, scrollMarginTop: 0},
  side: {position: {default: 'sticky', [STACKED]: 'static'}, top: 28, paddingInline: {default: 0, [PHONE]: 4}},
  sheetName: {margin: 0, fontSize: 22, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.015em'},
  settings: {display: {default: 'grid', [STACKED]: 'flex'}, gridTemplateColumns: 'minmax(0, 1fr)', flexWrap: 'wrap', rowGap: 14, columnGap: 20, marginBlockStart: 14, alignItems: 'center'},
  settingWide: {width: {default: '100%', [STACKED]: 200, [PHONE]: '100%'}},
  paper: {minWidth: 0, boxSizing: 'border-box', borderRadius: 20, backgroundColor: 'var(--color-background-card)', boxShadow: 'var(--shadow-low)', overflow: 'hidden'},
  pad: {padding: {default: 32, [PHONE]: 18}},

  // ---- type sheet ----
  typeRow: {
    display: 'grid',
    gridTemplateColumns: {default: '124px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 24,
    rowGap: 4,
    alignItems: 'center',
    paddingInline: {default: 32, [PHONE]: 18},
    paddingBlock: {default: 15, [PHONE]: 13},
    borderBlockStartWidth: {default: '1px', ':first-child': '0px'},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  typeName: {fontSize: 14, lineHeight: '20px'},
  typeSpec: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  typeSample: {position: 'relative', minWidth: 0},
  typeWords: {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0},
  cap: {display: 'inline-block', width: 0, height: '1cap', verticalAlign: 'baseline'},
  letterLine: {position: 'absolute', insetInline: {default: '-24px -32px', [PHONE]: '-18px'}, height: 1, backgroundColor: 'var(--hl-line)', pointerEvents: 'none'},
  lineAt: (top: number) => ({top}),

  // ---- page headings ----
  cover: {display: 'block', width: '100%', height: {default: 196, [PHONE]: 132}},
  crumbs: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 14, minHeight: 28},
  pager: {display: 'flex', alignItems: 'center', gap: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  headRow: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 18, rowGap: 16},
  headWords: {flexGrow: 1, flexBasis: 0, minWidth: {default: 260, [PHONE]: 220}},
  headTitle: {display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'},
  h1: {margin: 0, fontSize: {default: 34, [PHONE]: 28}, lineHeight: {default: '42px', [PHONE]: '34px'}, fontWeight: 600, letterSpacing: '-0.025em'},
  meta: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 2, marginBlockStart: 6, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', gap: 8},
  body: {marginBlockStart: 26, display: 'grid', gap: 10},
  bodyLine: {height: 10, borderRadius: 5, backgroundColor: 'var(--color-overlay-pressed)'},
  bodyWidth: (width: string) => ({width}),

  // ---- section headings ----
  secHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', minHeight: 36, paddingBlockEnd: 10},
  secRule: {borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border-emphasized)'},
  secTitle: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  secNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  secTabs: {marginBlockEnd: 8},
  secFilter: {width: 176},

  // ---- rows ----
  task: {display: 'grid', gridTemplateColumns: {default: '26px minmax(0, 1fr) 132px 92px', [PHONE]: '26px minmax(0, 1fr) auto'}, columnGap: 12, alignItems: 'center', minHeight: 44, fontSize: 15, lineHeight: '22px'},
  taskLine: {borderBlockStartWidth: {default: '1px', ':first-child': '0px'}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  taskName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  taskDone: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through'},
  taskWho: {display: {default: 'block', [PHONE]: 'none'}, fontSize: 14, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  taskDue: {fontSize: 14, color: 'var(--color-text-secondary)', textAlign: 'end'},
  glyph: {
    display: 'grid',
    placeItems: 'center',
    width: 26,
    height: 26,
    padding: 0,
    borderWidth: 0,
    borderRadius: 13,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  glyphDone: {color: 'var(--color-success)'},

  // ---- list specimens ----
  listPad: {paddingBlock: 14, paddingInline: {default: 20, [PHONE]: 8}},
  end: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  endRow: {display: 'flex', alignItems: 'center', gap: 4},
  bulk: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, paddingInline: 12, marginBlockEnd: 6, borderRadius: 12, backgroundColor: 'var(--color-background-muted)', fontSize: 14, lineHeight: '20px'},
  bulkWords: {flexGrow: 1},
  roster: {position: 'relative', height: 384, overflowY: 'auto'},
  letter: {position: 'sticky', top: 0, zIndex: 1, paddingInline: {default: 32, [PHONE]: 20}, paddingBlock: 5, fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--hl-red)', backgroundColor: 'var(--color-background-card)', borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  rosterGroup: {paddingInline: {default: 23, [PHONE]: 8}, paddingBlock: 4},

  // ---- details ----
  detailHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 18},
  edit: {display: 'grid', gap: 16, maxWidth: 420},
});

// ============= DRAWINGS =============

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <path d="M10 9v16M20 9v16M10 17h10" stroke="var(--color-on-accent)" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M25 9.5v0M25 17v0M25 24.5v0" stroke="var(--hl-red)" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

const SNOW = Array.from({length: 46}, (_, i) => ({x: (i * 173) % 900, y: (i * 61) % 150, r: 1 + ((i * 7) % 3) * 0.5}));

function Cover() {
  return (
    <svg viewBox="0 0 900 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.cover)}>
      <defs>
        <linearGradient id="hl-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101B34" />
          <stop offset="1" stopColor="#3B5678" />
        </linearGradient>
        {/* The light is strongest at the lamp and gone before either end. */}
        <radialGradient id="hl-beam" gradientUnits="userSpaceOnUse" cx="690" cy="63" r="240">
          <stop offset="0" stopColor="#FFE7A3" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFE7A3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="900" height="200" fill="url(#hl-night)" />
      <path d="M0 132 90 104l80 22 96-40 110 46 90-26 130 30 120-34 184 34v64H0Z" fill="#1B2A44" />
      <path d="M690 60 900 26v52L690 66Z" fill="url(#hl-beam)" />
      <path d="M690 60 440 38v40L690 66Z" fill="url(#hl-beam)" />
      <path d="M682 74h16l5 66h-26Z" fill="#E9E4DA" />
      <path d="M680.5 96h19l1.5 16h-22Z" fill="#B4232F" />
      <rect x="681" y="56" width="18" height="16" rx="2" fill="#FFD766" />
      <path d="M678 56h24l-12-11Z" fill="#B4232F" />
      <rect y="146" width="900" height="54" fill="#0D1830" />
      <g transform="translate(300 98)">
        <path d="M0 40h196l-18 22H18Z" fill="#B4232F" />
        <rect x="26" y="20" width="140" height="21" rx="3" fill="#F1ECE2" />
        <rect x="44" y="4" width="92" height="17" rx="3" fill="#F1ECE2" />
        <rect x="102" y="-16" width="18" height="21" rx="2" fill="#B4232F" />
        <g fill="#FFD766">
          {[34, 52, 70, 88, 106, 124, 142].map(x => (
            <rect key={x} x={x} y="26" width="10" height="8" rx="2" />
          ))}
          {[52, 70, 88, 106].map(x => (
            <rect key={x} x={x} y="9" width="10" height="7" rx="2" />
          ))}
        </g>
      </g>
      <g stroke="#FFD766" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round">
        <path d="M336 168h40M396 176h60M352 186h30M430 164h26M676 160h28M684 172h14" />
      </g>
      <g fill="#FFFFFF" opacity="0.8">
        {SNOW.map((flake, index) => (
          <circle key={index} cx={flake.x} cy={flake.y} r={flake.r} />
        ))}
      </g>
    </svg>
  );
}

function StateGlyph({state}: {state: TaskState}) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {state === 'done' ? (
        <>
          <circle cx="9" cy="9" r="8" fill="currentColor" />
          <path d="m5.5 9.3 2.3 2.3 4.7-5" fill="none" stroke="var(--color-background-card)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <circle cx="9" cy="9" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      )}
      {state === 'doing' && <path d="M9 4.600a4.4 4.4 0 0 1 0 8.800Z" fill="var(--color-text-primary)" />}
    </svg>
  );
}

// ============= SHEET FRAME =============

function Sheet({id, name, settings, children}: {id: string; name: string; settings: ReactNode; children: ReactNode}) {
  return (
    <section id={\`hl-\${id}\`} aria-labelledby={\`hl-\${id}-name\`} {...stylex.props(s.sheet)}>
      <div {...stylex.props(s.side)}>
        <Heading level={2} id={\`hl-\${id}-name\`} xstyle={s.sheetName}>
          {name}
        </Heading>
        <div {...stylex.props(s.settings)}>{settings}</div>
      </div>
      <div {...stylex.props(s.paper)}>{children}</div>
    </section>
  );
}

function Choose({label, value, options, onChange}: {label: string; value: string; options: [string, string][]; onChange: (value: string) => void}) {
  return (
    <div {...stylex.props(s.settingWide)}>
      <Selector label={label} width="100%" value={value} onChange={onChange} options={options.map(option => ({value: option[0], label: option[1]}))} />
    </div>
  );
}

// ============= SIZES =============

const SIZES: {name: string; level: HeadingLevel; type?: HeadingType}[] = [
  {name: 'Display 1', level: 1, type: 'display-1'},
  {name: 'Display 2', level: 1, type: 'display-2'},
  {name: 'Display 3', level: 1, type: 'display-3'},
  {name: 'Heading 1', level: 1},
  {name: 'Heading 2', level: 2},
  {name: 'Heading 3', level: 3},
  {name: 'Heading 4', level: 4},
  {name: 'Heading 5', level: 5},
  {name: 'Heading 6', level: 6},
];

const WEIGHTS: Record<string, string> = {'400': 'regular', '500': 'medium', '600': 'semibold', '700': 'bold'};

interface Letters {
  cap: number;
  base: number;
  spec: string;
}

function TypeRow({name, level, type, words, hasLines}: {name: string; level: HeadingLevel; type?: HeadingType; words: string; hasLines: boolean}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const capRef = useRef<HTMLSpanElement>(null);
  const [letters, setLetters] = useState<Letters | null>(null);

  useLayoutEffect(() => {
    const read = () => {
      const heading = capRef.current?.parentElement;
      if (!boxRef.current || !capRef.current || !heading) return;
      const box = boxRef.current.getBoundingClientRect();
      const cap = capRef.current.getBoundingClientRect();
      const style = getComputedStyle(heading);
      const px = (value: string) => Math.round(parseFloat(value) * 10) / 10;
      const next = {cap: cap.top - box.top, base: cap.bottom - box.top, spec: \`\${px(style.fontSize)} / \${px(style.lineHeight)} \${WEIGHTS[style.fontWeight] ?? style.fontWeight}\`};
      setLetters(current => (current && current.cap === next.cap && current.base === next.base && current.spec === next.spec ? current : next));
    };
    read();
    // Letters move when the web font arrives.
    let isLive = true;
    void document.fonts.ready.then(() => isLive && read());
    return () => {
      isLive = false;
    };
  }, [words]);

  return (
    <div {...stylex.props(s.typeRow)}>
      <div>
        <div {...stylex.props(s.typeName)}>{name}</div>
        <div {...stylex.props(s.typeSpec)}>{letters?.spec}</div>
      </div>
      <div ref={boxRef} {...stylex.props(s.typeSample)}>
        {hasLines && letters && (
          <>
            <span {...stylex.props(s.letterLine, s.lineAt(letters.cap))} />
            <span {...stylex.props(s.letterLine, s.lineAt(letters.base))} />
          </>
        )}
        <Heading level={level} type={type} accessibilityLevel={3} xstyle={s.typeWords}>
          <span ref={capRef} {...stylex.props(s.cap)} />
          {words}
        </Heading>
      </div>
    </div>
  );
}

function TypeSheet() {
  const [words, setWords] = useState('Winter Ferry opens Friday');
  const [hasLines, setHasLines] = useState(true);
  return (
    <Sheet
      id="type"
      name="Sizes"
      settings={
        <>
          <div {...stylex.props(s.settingWide)}>
            <TextInput label="Your words" width="100%" value={words} onChange={setWords} />
          </div>
          <Switch label="Letter lines" value={hasLines} onChange={setHasLines} />
        </>
      }>
      {SIZES.map(size => (
        <TypeRow key={size.name} name={size.name} level={size.level} type={size.type} words={words || 'Winter Ferry'} hasLines={hasLines} />
      ))}
    </Sheet>
  );
}

// ============= PAGE HEADINGS =============

type HeadKind = 'plain' | 'person' | 'trail' | 'cover';

const FILLER = ['92%', '100%', '64%'];

function PageHeadings() {
  const [kind, setKind] = useState<HeadKind>('cover');
  const [hasMeta, setHasMeta] = useState(true);
  const [hasActions, setHasActions] = useState(true);
  const [scene, setScene] = useState(1);
  const title = kind === 'person' ? 'Astrid Lie' : kind === 'trail' ? SCENES[scene].name : 'Winter Ferry';
  const meta = kind === 'person' ? ['Joined in 2019', 'Five plays', 'astrid@lanternhouse.no'] : kind === 'trail' ? [\`Scene \${scene + 1}\`, \`\${SCENES[scene].minutes} minutes\`] : ['Opens January 15', '14 shows', '212 seats'];
  const actions = kind === 'person' ? ['Call', 'Message'] : kind === 'trail' ? ['Print', 'Edit scene'] : ['Share', 'Sell tickets'];
  return (
    <Sheet
      id="page"
      name="Page headings"
      settings={
        <>
          <Choose
            label="Kind"
            value={kind}
            onChange={value => setKind(value as HeadKind)}
            options={[
              ['cover', 'With a cover'],
              ['plain', 'Plain'],
              ['person', 'A person'],
              ['trail', 'Inside something'],
            ]}
          />
          <Switch label="Facts" value={hasMeta} onChange={setHasMeta} />
          <Switch label="Buttons" value={hasActions} onChange={setHasActions} />
        </>
      }>
      {kind === 'cover' && <Cover />}
      <div {...stylex.props(s.pad)}>
        {kind === 'trail' && (
          <div {...stylex.props(s.crumbs)}>
            <Breadcrumbs>
              <BreadcrumbItem onClick={() => setKind('cover')}>Winter Ferry</BreadcrumbItem>
              <BreadcrumbItem isCurrent>Scenes</BreadcrumbItem>
            </Breadcrumbs>
            <div {...stylex.props(s.pager)}>
              {scene + 1} of {SCENES.length}
              <IconButton label="Scene before" size="sm" variant="ghost" icon={<Icon icon={ChevronLeftIcon} size="sm" />} isDisabled={scene === 0} onClick={() => setScene(scene - 1)} />
              <IconButton label="Next scene" size="sm" variant="ghost" icon={<Icon icon={ChevronRightIcon} size="sm" />} isDisabled={scene === SCENES.length - 1} onClick={() => setScene(scene + 1)} />
            </div>
          </div>
        )}
        <div {...stylex.props(s.headRow)}>
          {kind === 'person' && <Avatar name="Astrid Lie" size={72} />}
          <div {...stylex.props(s.headWords)}>
            <div {...stylex.props(s.headTitle)}>
              <Heading level={1} accessibilityLevel={3} xstyle={s.h1}>
                {title}
              </Heading>
              {kind === 'person' && <Badge label="Director" />}
            </div>
            {hasMeta && (
              <div {...stylex.props(s.meta)}>
                {meta.map(fact => (
                  <span key={fact}>{fact}</span>
                ))}
              </div>
            )}
          </div>
          {hasActions && (
            <div {...stylex.props(s.actions)}>
              <Button label={actions[0]} />
              <Button label={actions[1]} variant="primary" />
            </div>
          )}
        </div>
        <div aria-hidden="true" {...stylex.props(s.body)}>
          {FILLER.map(width => (
            <span key={width} {...stylex.props(s.bodyLine, s.bodyWidth(width))} />
          ))}
        </div>
      </div>
    </Sheet>
  );
}

// ============= SECTION HEADINGS =============

interface TaskProps {
  tasks: Task[];
  onTasks: (next: Task[]) => void;
}

function TaskRow({task, onState}: {task: Task; onState: () => void}) {
  return (
    <div {...stylex.props(s.task, s.taskLine)}>
      <button type="button" aria-label={\`\${STATE_NAMES[task.state]}. Change \${task.title}\`} title={STATE_NAMES[task.state]} onClick={onState} {...stylex.props(s.glyph, task.state === 'done' && s.glyphDone)}>
        <StateGlyph state={task.state} />
      </button>
      <span {...stylex.props(s.taskName, task.state === 'done' && s.taskDone)}>{task.title}</span>
      <span {...stylex.props(s.taskWho)}>{task.who}</span>
      <span {...stylex.props(s.taskDue)}>{task.due}</span>
    </div>
  );
}

const cycle = (tasks: Task[], id: string) => tasks.map(task => (task.id === id ? {...task, state: NEXT_STATE[task.state]} : task));

type SecKind = 'rule' | 'buttons' | 'tabs' | 'filter';
const EXTRA_TASKS = ['Call the ferry company', 'Tape the stage edges', 'Order cough drops', 'Test the ship horn'];

function SectionHeadings({tasks, onTasks}: TaskProps) {
  const [kind, setKind] = useState<SecKind>('tabs');
  const [tab, setTab] = useState('all');
  const [who, setWho] = useState('all');
  const open = tasks.filter(task => task.state !== 'done').length;
  const shown = tasks.filter(task => (kind === 'tabs' && tab !== 'all' ? (tab === 'done') === (task.state === 'done') : true)).filter(task => (kind === 'filter' && who !== 'all' ? task.who === who : true));
  const added = tasks.length - START_TASKS.length;
  const people = Array.from(new Set(tasks.map(task => task.who)));
  return (
    <Sheet
      id="section"
      name="Section headings"
      settings={
        <Choose
          label="Kind"
          value={kind}
          onChange={value => setKind(value as SecKind)}
          options={[
            ['tabs', 'With tabs'],
            ['buttons', 'With a button'],
            ['filter', 'With a filter'],
            ['rule', 'With a line'],
          ]}
        />
      }>
      <div {...stylex.props(s.pad)}>
        <div {...stylex.props(s.secHead, kind === 'rule' && s.secRule)}>
          <Heading level={3} xstyle={s.secTitle}>
            Before opening night
          </Heading>
          {kind === 'rule' && <span {...stylex.props(s.secNote)}>{open} left</span>}
          {kind === 'buttons' && (
            <Button
              label="Add task"
              icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
              isDisabled={added >= EXTRA_TASKS.length}
              onClick={() => onTasks([...tasks, {id: \`new\${added}\`, title: EXTRA_TASKS[added], who: 'Birgit Moe', due: 'Friday', state: 'todo'}])}
            />
          )}
          {kind === 'filter' && (
            <div {...stylex.props(s.secFilter)}>
              <Selector label="Whose tasks" isLabelHidden width="100%" value={who} onChange={setWho} options={[{value: 'all', label: 'Everyone'}, ...people.map(name => ({value: name, label: name}))]} />
            </div>
          )}
        </div>
        {kind === 'tabs' && (
          <TabList value={tab} onChange={setTab} hasDivider xstyle={s.secTabs} aria-label="Tasks">
            <Tab value="all" label="All" endContent={<Badge label={tasks.length} />} />
            <Tab value="left" label="Left to do" endContent={<Badge label={open} />} />
            <Tab value="done" label="Done" endContent={<Badge label={tasks.length - open} />} />
          </TabList>
        )}
        {shown.length === 0 ? (
          <EmptyState isCompact title={tab === 'done' ? 'Nothing done yet' : 'Nothing left to do'} description="Click a circle in All to change a task." />
        ) : (
          <div>
            {shown.map(task => (
              <TaskRow key={task.id} task={task} onState={() => onTasks(cycle(tasks, task.id))} />
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}

// ============= LISTS =============

type ListKind = 'people' | 'checks' | 'letters' | 'order';

function Lists({tasks, onTasks}: TaskProps) {
  const [kind, setKind] = useState<ListKind>('checks');
  const [density, setDensity] = useState<ListDensity>('balanced');
  const [hasLines, setHasLines] = useState(true);
  const [picked, setPicked] = useState<string[]>(['t2', 't3']);
  const [scenes, setScenes] = useState(SCENES);
  const [person, setPerson] = useState('Astrid Lie');

  const letters = useMemo(() => {
    const groups = new Map<string, typeof PEOPLE>();
    for (const entry of PEOPLE) groups.set(entry.name[0], [...(groups.get(entry.name[0]) ?? []), entry]);
    return Array.from(groups);
  }, []);

  const move = (from: number, to: number) => {
    const next = [...scenes];
    const [taken] = next.splice(from, 1);
    next.splice(to, 0, taken);
    setScenes(next);
  };
  const live = picked.filter(id => tasks.some(task => task.id === id));
  const allPicked = live.length === tasks.length;

  return (
    <Sheet
      id="lists"
      name="Lists"
      settings={
        <>
          <Choose
            label="Kind"
            value={kind}
            onChange={value => setKind(value as ListKind)}
            options={[
              ['checks', 'Choose several'],
              ['people', 'Open one'],
              ['letters', 'A to Z'],
              ['order', 'In order'],
            ]}
          />
          <div {...stylex.props(s.settingWide)}>
            <SegmentedControl label="Row height" layout="fill" value={density} onChange={value => setDensity(value as ListDensity)}>
              <SegmentedControlItem value="compact" label="S" aria-label="Compact" />
              <SegmentedControlItem value="balanced" label="M" aria-label="Balanced" />
              <SegmentedControlItem value="spacious" label="L" aria-label="Spacious" />
            </SegmentedControl>
          </div>
          <Switch label="Lines" value={hasLines} onChange={setHasLines} />
        </>
      }>
      {kind === 'checks' && (
        <div {...stylex.props(s.listPad)}>
          <div {...stylex.props(s.bulk)}>
            <CheckboxInput label="Choose all" isLabelHidden value={allPicked ? true : live.length > 0 ? 'indeterminate' : false} onChange={isOn => setPicked(isOn ? tasks.map(task => task.id) : [])} />
            <span aria-live="polite" {...stylex.props(s.bulkWords)}>
              {live.length > 0 ? \`\${live.length} chosen\` : 'Choose some tasks'}
            </span>
            <Button
              label="Mark done"
              size="sm"
              isDisabled={live.length === 0}
              onClick={() => {
                onTasks(tasks.map(task => (live.includes(task.id) ? {...task, state: 'done'} : task)));
                setPicked([]);
              }}
            />
          </div>
          <List density={density} hasDividers={hasLines}>
            {tasks.map(task => {
              const isOn = live.includes(task.id);
              const flip = () => setPicked(isOn ? live.filter(id => id !== task.id) : [...live, task.id]);
              return (
                <ListItem
                  key={task.id}
                  startContent={<CheckboxInput label={task.title} isLabelHidden value={isOn} onChange={flip} />}
                  label={<span {...stylex.props(task.state === 'done' && s.taskDone)}>{task.title}</span>}
                  description={density === 'compact' ? undefined : task.who}
                  endContent={<span {...stylex.props(s.end)}>{task.state === 'done' ? 'Done' : task.due}</span>}
                />
              );
            })}
          </List>
        </div>
      )}
      {kind === 'people' && (
        <div {...stylex.props(s.listPad)}>
          <List density={density} hasDividers={hasLines}>
            {PEOPLE.map(entry => (
              <ListItem
                key={entry.name}
                startContent={<Avatar name={entry.name} size={density === 'compact' ? 24 : density === 'balanced' ? 36 : 40} />}
                label={entry.name}
                description={entry.role}
                endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                isSelected={person === entry.name}
                onClick={() => setPerson(entry.name)}
              />
            ))}
          </List>
        </div>
      )}
      {kind === 'letters' && (
        <div role="region" aria-label="Company, A to Z" tabIndex={0} {...stylex.props(s.roster)}>
          {letters.map(([letter, entries]) => (
            <div key={letter}>
              <div {...stylex.props(s.letter)}>{letter}</div>
              <div {...stylex.props(s.rosterGroup)}>
                <List density={density} hasDividers={hasLines}>
                  {entries.map(entry => (
                    <ListItem key={entry.name} label={entry.name} endContent={<span {...stylex.props(s.end)}>{entry.role}</span>} />
                  ))}
                </List>
              </div>
            </div>
          ))}
        </div>
      )}
      {kind === 'order' && (
        <div {...stylex.props(s.listPad)}>
          <List density={density} hasDividers={hasLines} listStyle="decimal">
            {scenes.map((scene, index) => (
              <ListItem
                key={scene.name}
                align="first-line"
                label={scene.name}
                endContent={
                  <span {...stylex.props(s.endRow)}>
                    <span {...stylex.props(s.end)}>{scene.minutes} min</span>
                    <MoreMenu
                      label={\`Move \${scene.name}\`}
                      size="sm"
                      items={[
                        {label: 'Move up', icon: ArrowUpIcon, isDisabled: index === 0, onClick: () => move(index, index - 1)},
                        {label: 'Move down', icon: ArrowDownIcon, isDisabled: index === scenes.length - 1, onClick: () => move(index, index + 1)},
                        {type: 'divider'},
                        {label: 'Cut this scene', icon: Trash2Icon, variant: 'destructive', isDisabled: scenes.length === 1, onClick: () => setScenes(scenes.filter(entry => entry !== scene))},
                      ]}
                    />
                  </span>
                }
              />
            ))}
          </List>
        </div>
      )}
    </Sheet>
  );
}

// ============= DETAILS =============

const START_FACTS = {Venue: 'Lantern House, Bergen', Director: 'Astrid Lie', Opens: 'Friday, January 15', Length: '1 hour 13 minutes', Seats: '212', Tickets: 'From 180 kr'};
type FactName = keyof typeof START_FACTS;
const FACT_NAMES = Object.keys(START_FACTS) as FactName[];

function Details() {
  const [columns, setColumns] = useState('2');
  const [place, setPlace] = useState<'start' | 'top'>('top');
  const [facts, setFacts] = useState<Record<FactName, string>>(START_FACTS);
  const [draft, setDraft] = useState<Record<FactName, string> | null>(null);
  return (
    <Sheet
      id="details"
      name="Details"
      settings={
        <>
          <Choose
            label="Columns"
            value={columns}
            onChange={setColumns}
            options={[
              ['1', 'One'],
              ['2', 'Two'],
              ['3', 'Three'],
            ]}
          />
          <Choose
            label="Names go"
            value={place}
            onChange={value => setPlace(value as 'start' | 'top')}
            options={[
              ['top', 'Above'],
              ['start', 'Beside'],
            ]}
          />
        </>
      }>
      <div {...stylex.props(s.pad)}>
        <div {...stylex.props(s.detailHead)}>
          <Heading level={3} xstyle={s.secTitle}>
            About the play
          </Heading>
          {!draft && <Button label="Edit" variant="ghost" icon={<Icon icon={PencilIcon} size="sm" color="inherit" />} onClick={() => setDraft(facts)} />}
        </div>
        {draft ? (
          <form
            {...stylex.props(s.edit)}
            onSubmit={event => {
              event.preventDefault();
              setFacts(draft);
              setDraft(null);
            }}>
            {FACT_NAMES.map(name => (
              <TextInput key={name} label={name} width="100%" value={draft[name]} onChange={value => setDraft({...draft, [name]: value})} />
            ))}
            <div {...stylex.props(s.actions)}>
              <Button label="Save" type="submit" variant="primary" />
              <Button label="Cancel" variant="ghost" onClick={() => setDraft(null)} />
            </div>
          </form>
        ) : (
          <MetadataList columns={Number(columns)} label={{position: place, width: 96}}>
            {FACT_NAMES.map(name => (
              <MetadataListItem key={name} label={name}>
                {facts[name] || 'Not set'}
              </MetadataListItem>
            ))}
          </MetadataList>
        )}
      </div>
    </Sheet>
  );
}

// ============= PAGE =============

export default function HeadingsListsGallery() {
  const [tasks, setTasks] = useState(START_TASKS);
  const jump = (id: string) => {
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(\`hl-\${id}\`)?.scrollIntoView({block: 'start', behavior: isCalm ? 'auto' : 'smooth'});
  };
  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={4}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <Mark />
                <Heading level={1} xstyle={s.titleText}>
                  Headings and lists
                </Heading>
              </div>
              <nav aria-label="Jump to" {...stylex.props(s.jumps)}>
                {SHEETS.map(sheet => (
                  <button key={sheet.id} type="button" onClick={() => jump(sheet.id)} {...stylex.props(s.jump)}>
                    {sheet.name}
                  </button>
                ))}
              </nav>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <TypeSheet />
              <PageHeadings />
              <SectionHeadings tasks={tasks} onTasks={setTasks} />
              <Lists tasks={tasks} onTasks={setTasks} />
              <Details />
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};