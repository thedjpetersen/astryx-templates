var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Layout Primitives Gallery: six small screens built only from Stack, Grid,
 * Card, Section and Divider, with their spacing painted on so you can see it.
 *
 * Frame: LayoutHeader (name, which spacing to paint, reset) | LayoutContent: a
 * 232 column with the six screens and the parts of the open one, a canvas whose
 * page can be dragged wider or narrower, and a 296 column for the chosen part.
 *
 * Each screen is a plain tree of parts. The page, the outline, the code and the
 * settings are all drawn from that tree, and every setting writes back to it.
 * The painted padding and gaps are measured from the page after it is drawn.
 *
 * Responsive contract:
 * - >=1120px: screens and parts | canvas | settings.
 * - 800-1119px: screens and parts | canvas, with the settings under it.
 * - <800px: one column. The six screens become a strip that scrolls sideways.
 *
 * Container policy: the page on the canvas is the only raised surface.
 *
 * Color policy: tokens for chrome. Green is padding, pink is gap, blue is the
 * chosen part. The same three are used in every column.
 *
 * Fixture policy: one swimming club. No clocks, randomness, or network assets.
 */

import {useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card, type CardVariant} from '@astryxdesign/core/Card';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, type SpacingStep} from '@astryxdesign/core/Layout';
import {Section, type SectionVariant} from '@astryxdesign/core/Section';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {StackItem} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {RotateCcwIcon} from 'lucide-react';

// ============= THE TREE =============

type PartType = 'VStack' | 'HStack' | 'StackItem' | 'Grid' | 'Card' | 'Section' | 'Divider' | 'Content';
type Align = 'start' | 'center' | 'end' | 'stretch';
type Justify = 'start' | 'center' | 'end' | 'between';

interface PartProps {
  gap?: SpacingStep;
  padding?: SpacingStep;
  align?: Align;
  justify?: Justify;
  isWrapped?: boolean;
  minWidth?: number;
  card?: CardVariant;
  section?: SectionVariant;
  orientation?: 'horizontal' | 'vertical';
  label?: string;
}

interface Part {
  id: string;
  type: PartType;
  props: PartProps;
  /** What a Content part shows. */
  leaf?: LeafId;
  children?: Part[];
}

const part = (id: string, type: Exclude<PartType, 'Content'>, props: PartProps, children?: Part[]): Part => ({id, type, props, children});
const show = (leaf: LeafId): Part => ({id: \`leaf-\${leaf}\`, type: 'Content', props: {}, leaf});

const LEAF_NAMES = {
  pool: 'Picture',
  classTitle: 'Class name',
  price: 'Price',
  book: 'Button',
  coach: 'Avatar',
  coachName: 'Name and time',
  coachText: 'Message',
  ana: 'Avatar',
  anaText: 'Reply',
  t1: 'Time',
  c1: 'Class',
  s1: 'Badge',
  t2: 'Time',
  c2: 'Class',
  s2: 'Badge',
  t3: 'Time',
  c3: 'Class',
  s3: 'Badge',
  k1: 'Water',
  k2: 'Lanes',
  k3: 'Air',
  k4: 'Swimmers',
  k5: 'Showers',
  k6: 'Closes',
  today: 'Text',
  tomorrow: 'Text',
  f1: 'Fact',
  f2: 'Fact',
  f3: 'Fact',
  logo: 'Logo',
  join: 'Button',
  nav: 'Links',
  welcome: 'Welcome text',
} as const;
type LeafId = keyof typeof LEAF_NAMES;

interface Screen {
  id: string;
  name: string;
  width: number;
  /** The part that is chosen when the screen opens. */
  focus: string;
  root: Part;
}

const lineItem = (n: 1 | 2 | 3): Part =>
  part(\`row\${n}\`, 'HStack', {gap: 4, padding: 3, align: 'center', justify: 'start'}, [show(\`t\${n}\`), part(\`fill\${n}\`, 'StackItem', {}, [show(\`c\${n}\`)]), show(\`s\${n}\`)]);

const kpi = (n: 1 | 2 | 3 | 4 | 5 | 6): Part => part(\`card\${n}\`, 'Card', {padding: 4, card: 'muted'}, [show(\`k\${n}\`)]);

const SCREENS: Screen[] = [
  {
    id: 'card',
    name: 'Card',
    width: 360,
    focus: 'body',
    root: part('page', 'Section', {padding: 5, section: 'transparent'}, [
      part('card', 'Card', {padding: 0, card: 'default'}, [
        show('pool'),
        part('body', 'VStack', {gap: 4, padding: 4, align: 'stretch'}, [show('classTitle'), part('foot', 'HStack', {gap: 3, padding: 0, align: 'center', justify: 'between'}, [show('price'), show('book')])]),
      ]),
    ]),
  },
  {
    id: 'media',
    name: 'Message',
    width: 480,
    focus: 'thread',
    root: part('page', 'Section', {padding: 5, section: 'transparent'}, [
      part('thread', 'HStack', {gap: 3, padding: 0, align: 'start', justify: 'start'}, [
        show('coach'),
        part('words', 'StackItem', {}, [
          part('stack', 'VStack', {gap: 2, padding: 0, align: 'stretch'}, [
            show('coachName'),
            show('coachText'),
            part('reply', 'HStack', {gap: 2, padding: 0, align: 'start', justify: 'start'}, [show('ana'), part('replyWords', 'StackItem', {}, [show('anaText')])]),
          ]),
        ]),
      ]),
    ]),
  },
  {
    id: 'list',
    name: 'List',
    width: 480,
    focus: 'row1',
    root: part('page', 'Section', {padding: 3, section: 'transparent'}, [
      part('list', 'VStack', {gap: 0, padding: 0, align: 'stretch'}, [
        lineItem(1),
        part('line1', 'Divider', {orientation: 'horizontal'}),
        lineItem(2),
        part('line2', 'Divider', {orientation: 'horizontal'}),
        lineItem(3),
      ]),
    ]),
  },
  {
    id: 'grid',
    name: 'Grid',
    width: 560,
    focus: 'grid',
    root: part('page', 'Section', {padding: 5, section: 'transparent'}, [part('grid', 'Grid', {gap: 4, minWidth: 150}, [kpi(1), kpi(2), kpi(3), kpi(4), kpi(5), kpi(6)])]),
  },
  {
    id: 'dividers',
    name: 'Dividers',
    width: 480,
    focus: 'facts',
    root: part('page', 'Section', {padding: 5, section: 'transparent'}, [
      part('stack', 'VStack', {gap: 4, padding: 0, align: 'stretch'}, [
        show('today'),
        part('labelled', 'Divider', {orientation: 'horizontal', label: 'Tomorrow'}),
        show('tomorrow'),
        part('plain', 'Divider', {orientation: 'horizontal'}),
        part('facts', 'HStack', {gap: 4, padding: 0, align: 'stretch', justify: 'start'}, [
          show('f1'),
          part('bar1', 'Divider', {orientation: 'vertical'}),
          show('f2'),
          part('bar2', 'Divider', {orientation: 'vertical'}),
          show('f3'),
        ]),
      ]),
    ]),
  },
  {
    id: 'page',
    name: 'Page',
    width: 600,
    focus: 'main',
    root: part('page', 'VStack', {gap: 0, padding: 0, align: 'stretch'}, [
      part('top', 'HStack', {gap: 3, padding: 4, align: 'center', justify: 'between'}, [show('logo'), show('join')]),
      part('line', 'Divider', {orientation: 'horizontal'}),
      part('main', 'HStack', {gap: 6, padding: 5, align: 'start', justify: 'start', isWrapped: true}, [show('nav'), part('mainFill', 'StackItem', {}, [show('welcome')])]),
    ]),
  },
];

const START_TREES: Record<string, Part> = Object.fromEntries(SCREENS.map(screen => [screen.id, screen.root]));

function findPart(root: Part, id: string): Part | null {
  if (root.id === id) return root;
  for (const child of root.children ?? []) {
    const hit = findPart(child, id);
    if (hit) return hit;
  }
  return null;
}

function editPart(root: Part, id: string, patch: PartProps): Part {
  if (root.id === id) return {...root, props: {...root.props, ...patch}};
  if (!root.children) return root;
  return {...root, children: root.children.map(child => editPart(child, id, patch))};
}

function listParts(root: Part, depth = 0): {part: Part; depth: number}[] {
  return [{part: root, depth}, ...(root.children ?? []).flatMap(child => listParts(child, depth + 1))];
}

// ============= CODE FROM THE TREE =============

function openTag(node: Part): string {
  const {props, type} = node;
  const bits: string[] = [type];
  if (type === 'StackItem') bits.push('size="fill"');
  if (type === 'Card' && props.card !== 'default') bits.push(\`variant="\${props.card}"\`);
  if (type === 'Section') bits.push(\`variant="\${props.section}"\`);
  if (type === 'Grid') bits.push(\`columns={{minWidth: \${props.minWidth}}}\`);
  if (props.gap !== undefined) bits.push(\`gap={\${props.gap}}\`);
  if (props.padding !== undefined && !(props.padding === 0 && type !== 'Card')) bits.push(\`padding={\${props.padding}}\`);
  if (type === 'HStack' || type === 'VStack') {
    if (props.align && props.align !== 'stretch') bits.push(\`align="\${props.align}"\`);
    if (props.justify && props.justify !== 'start') bits.push(\`justify="\${props.justify}"\`);
    if (props.isWrapped) bits.push('wrap="wrap"');
  }
  if (type === 'Divider') {
    bits.push('variant="strong"');
    if (props.orientation === 'vertical') bits.push('orientation="vertical"');
    if (props.label) bits.push(\`label="\${props.label}"\`);
  }
  return \`<\${bits.join(' ')}\`;
}

function toCode(root: Part, chosen: string): {code: string; hit: number[]} {
  const lines: string[] = [];
  let hit: number[] = [];
  const walk = (node: Part, depth: number) => {
    const pad = '  '.repeat(depth);
    if (node.type === 'Content') {
      lines.push(\`\${pad}{/* \${LEAF_NAMES[node.leaf as LeafId].toLowerCase()} */}\`);
      return;
    }
    if (node.id === chosen) hit = [lines.length + 1];
    if (!node.children) {
      lines.push(\`\${pad}\${openTag(node)} />\`);
      return;
    }
    lines.push(\`\${pad}\${openTag(node)}>\`);
    node.children.forEach(child => walk(child, depth + 1));
    lines.push(\`\${pad}</\${node.type}>\`);
  };
  walk(root, 0);
  return {code: lines.join('\\n'), hit};
}

// ============= STYLES =============

const PALETTE = {
  '--lp-pad': 'light-dark(#1E9E57, #58D68D)',
  '--lp-pad-soft': 'light-dark(rgba(46, 184, 108, 0.24), rgba(88, 214, 141, 0.24))',
  '--lp-gap': 'light-dark(#D3217B, #FF7DBB)',
  '--lp-gap-soft': 'light-dark(rgba(232, 60, 145, 0.2), rgba(255, 125, 187, 0.24))',
  '--lp-pick': 'light-dark(#1763E8, #74A7FF)',
  '--lp-pick-soft': 'light-dark(rgba(23, 99, 232, 0.1), rgba(116, 167, 255, 0.16))',
  '--lp-desk': 'light-dark(#F1F3F5, #141517)',
  '--lp-dot': 'light-dark(#CDD3DA, #33363B)',
  '--lp-page': 'light-dark(#FFFFFF, #1E2023)',
  '--lp-water': 'light-dark(#2FA8C9, #1F86A6)',
  '--color-background-body': 'light-dark(#FFFFFF, #0E0F11)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0E0F11)',
  // The stock dark value is darker than this page, which hides empty tracks.
  '--color-background-muted': 'light-dark(#0536590C, rgba(255, 255, 255, 0.1))',
  // Switches that are off use this, so it has to stand out from the page.
  '--color-background-gray': 'light-dark(#0A131733, rgba(160, 166, 178, 0.36))',
} as CSSProperties;

const UNDER = '@media (max-width: 1119px)';
const PHONE = '@media (max-width: 799px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, rowGap: 10, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, flexGrow: 1, flexBasis: 0, minWidth: 200},
  titleText: {fontSize: 16, lineHeight: '22px'},
  paint: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  headEnd: {display: 'flex', justifyContent: 'flex-end', flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},

  frame: {display: 'grid', height: {default: '100%', [PHONE]: 'auto'}, gridTemplateColumns: {default: '232px minmax(0, 1fr) 296px', [UNDER]: '232px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},

  // ---- screens and parts ----
  rail: {
    height: {default: '100%', [PHONE]: 'auto'},
    overflowY: {default: 'auto', [PHONE]: 'visible'},
    minWidth: 0,
    boxSizing: 'border-box',
    paddingBlock: {default: 20, [PHONE]: 14},
    paddingInline: {default: 16, [PHONE]: 0},
    borderInlineEndWidth: {default: '1px', [PHONE]: '0px'},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  screens: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'repeat(6, 92px)'}, gap: 8, overflowX: {default: 'visible', [PHONE]: 'auto'}, paddingInline: {default: 0, [PHONE]: 16}, paddingBlock: {default: 0, [PHONE]: 3}},
  screen: {
    display: 'grid',
    justifyItems: 'center',
    gap: 6,
    paddingBlockStart: 12,
    paddingBlockEnd: 8,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  screenOn: {backgroundColor: 'var(--color-overlay-pressed)', color: 'var(--color-text-primary)', fontWeight: 600},
  parts: {margin: 0, padding: 0, marginBlockStart: 22, listStyle: 'none', display: {default: 'block', [PHONE]: 'none'}},
  partRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 30,
    paddingInlineEnd: 8,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13.5,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  partOn: {backgroundColor: {default: 'var(--lp-pick-soft)', ':hover': 'var(--lp-pick-soft)'}, color: 'var(--lp-pick)', fontWeight: 600},
  partQuiet: {color: 'var(--color-text-secondary)', cursor: 'default', backgroundColor: {default: 'transparent', ':hover': 'transparent'}},
  partDepth: (depth: number) => ({paddingInlineStart: 8 + depth * 14}),
  partIcon: {flexShrink: 0},

  // ---- canvas ----
  main: {height: {default: '100%', [PHONE]: 'auto'}, overflowY: {default: 'auto', [PHONE]: 'visible'}, minWidth: 0},
  desk: {
    position: 'relative',
    boxSizing: 'border-box',
    minHeight: {default: 480, [PHONE]: 0},
    paddingBlockStart: 52,
    paddingBlockEnd: 48,
    paddingInline: {default: 40, [PHONE]: 16},
    backgroundColor: 'var(--lp-desk)',
    backgroundImage: 'radial-gradient(circle, var(--lp-dot) 1px, transparent 1.2px)',
    backgroundSize: '16px 16px',
  },
  sheetBox: {position: 'relative', maxWidth: '100%', marginInline: 'auto'},
  sheetWidth: (width: number) => ({width}),
  sheet: {position: 'relative', overflow: 'hidden', borderRadius: 14, backgroundColor: 'var(--lp-page)', boxShadow: 'var(--shadow-med)', cursor: 'default'},
  widthLine: {position: 'absolute', insetBlockStart: -26, insetInline: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  widthRule: {flexGrow: 1, height: 1, backgroundColor: 'var(--color-border-emphasized)'},
  handle: {
    position: 'absolute',
    insetBlock: 0,
    insetInlineEnd: -22,
    width: 22,
    display: 'grid',
    placeItems: 'center',
    cursor: 'ew-resize',
    touchAction: 'none',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  grip: {width: 5, height: 44, borderRadius: 3, backgroundColor: 'var(--color-text-secondary)', opacity: {default: 0.55, ':hover': 1}},
  paintLayer: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible'},
  padText: {fill: 'var(--lp-pad)', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-family-body)'},
  gapText: {fill: 'var(--lp-gap)', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-family-body)'},

  code: {paddingInline: {default: 40, [PHONE]: 16}, paddingBlockStart: 24, paddingBlockEnd: 40},

  // ---- settings ----
  settings: {
    boxSizing: 'border-box',
    height: '100%',
    overflowY: 'auto',
    padding: 22,
    borderInlineStartWidth: '1px',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  settingsUnder: {height: 'auto', borderInlineStartWidth: '0px', paddingInline: {default: 40, [PHONE]: 16}, paddingBlockEnd: 0, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 32},
  partTitle: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em'},
  partUse: {margin: 0, marginBlockStart: 2, marginBlockEnd: 16, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  model: {position: 'relative', display: 'grid', placeItems: 'center', height: 132, marginBlockEnd: 22, borderRadius: 12, backgroundColor: 'var(--lp-pad-soft)', color: 'var(--lp-pad)', fontSize: 13, lineHeight: '18px', fontWeight: 600},
  modelInner: {display: 'grid', placeItems: 'center', width: 'calc(100% - 76px)', height: 68, borderRadius: 7, backgroundColor: 'var(--color-background-body)', color: 'var(--lp-pick)', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--lp-pick)'},
  modelSide: {position: 'absolute'},
  modelTop: {insetBlockStart: 7},
  modelBottom: {insetBlockEnd: 7},
  modelLeft: {insetInlineStart: 0, width: 38, textAlign: 'center'},
  modelRight: {insetInlineEnd: 0, width: 38, textAlign: 'center'},
  controls: {display: 'grid', rowGap: 18, alignContent: 'start'},
  control: {display: 'grid', rowGap: 7},
  controlName: {display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--color-text-secondary)'},
  key: {width: 10, height: 10, borderRadius: 3},
  keyPad: {backgroundColor: 'var(--lp-pad)'},
  keyGap: {backgroundColor: 'var(--lp-gap)'},

  // ---- what the screens show ----
  leaf: {minWidth: 0},
  leafFixed: {flexShrink: 0},
  water: {display: 'block', width: '100%', height: 148, borderStartStartRadius: 15, borderStartEndRadius: 15},
  leafTitle: {fontSize: 17, lineHeight: '24px', fontWeight: 600},
  leafText: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  leafBody: {fontSize: 14, lineHeight: '20px'},
  leafStrong: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  leafBig: {fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.02em'},
  leafHero: {fontSize: 30, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.025em', marginBlockEnd: 6},
  links: {display: 'grid', gap: 8, width: 120, fontSize: 14, lineHeight: '20px'},
});

// ============= CONTENT =============

function Fact({big, small}: {big: string; small: string}) {
  return (
    <>
      <div {...stylex.props(s.leafBig)}>{big}</div>
      <div {...stylex.props(s.leafText)}>{small}</div>
    </>
  );
}

function Line({strong, text}: {strong: string; text: string}) {
  return (
    <>
      <div {...stylex.props(s.leafStrong)}>{strong}</div>
      <div {...stylex.props(s.leafText)}>{text}</div>
    </>
  );
}

function Pool() {
  return (
    <svg viewBox="0 0 320 148" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.water)}>
      <rect width="320" height="148" fill="var(--lp-water)" />
      {[28, 74, 120].map(y => (
        <g key={y}>
          <path d={\`M0 \${y}H320\`} stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="5" strokeDasharray="13 5" />
          <path d={\`M0 \${y}H320\`} stroke="#E8503A" strokeWidth="5" strokeDasharray="13 23" />
        </g>
      ))}
      <g fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round">
        <path d="M20 50q9-7 18 0t18 0M120 98q9-7 18 0t18 0M250 48q9-7 18 0t18 0M36 140q9-7 18 0t18 0M212 12q9-7 18 0t18 0" />
      </g>
      <g transform="translate(196 97)">
        <path d="M-44 4q-14-4-26 2M-44 0q-12 6-24 1" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M-40 2C-24-8 0-8 14 0 0 9-24 11-40 2Z" fill="#F0B98D" />
        <path d="M-40 2c8-5 18-7 28-7l-1 13c-10 1-20-1-27-6Z" fill="#1F3B73" />
        <path d="M6-3C18-14 32-13 40-6" stroke="#F0B98D" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="20" cy="1" r="8" fill="#F4D13D" />
      </g>
    </svg>
  );
}

const LEAVES: Record<LeafId, ReactNode> = {
  pool: <Pool />,
  classTitle: (
    <>
      <div {...stylex.props(s.leafTitle)}>Front crawl for adults</div>
      <div {...stylex.props(s.leafText)}>Six Tuesdays at 7 PM, from March 9</div>
    </>
  ),
  price: <div {...stylex.props(s.leafTitle)}>$84</div>,
  book: <Button label="Book a place" variant="primary" />,
  coach: <Avatar name="Dana Whitfield" size={40} />,
  coachName: <Line strong="Dana Whitfield" text="Coach, 8:15 AM" />,
  coachText: <div {...stylex.props(s.leafBody)}>Lane 4 is shut this morning while they fix the rope. We will start in lane 2, so bring the short fins.</div>,
  ana: <Avatar name="Ana Ruiz" size={24} />,
  anaText: <Line strong="Ana Ruiz" text="Mine broke. Are there spare ones?" />,
  t1: <div {...stylex.props(s.leafStrong)}>6:30</div>,
  c1: <Line strong="Early lanes" text="Anyone, no booking" />,
  s1: <Badge label="Open" variant="green" />,
  t2: <div {...stylex.props(s.leafStrong)}>9:00</div>,
  c2: <Line strong="Water babies" text="With Priya in the small pool" />,
  s2: <Badge label="2 left" variant="yellow" />,
  t3: <div {...stylex.props(s.leafStrong)}>7:00</div>,
  c3: <Line strong="Front crawl for adults" text="With Dana in lanes 1 and 2" />,
  s3: <Badge label="Full" variant="neutral" />,
  k1: <Fact big="28°" small="Water" />,
  k2: <Fact big="5 of 6" small="Lanes open" />,
  k3: <Fact big="24°" small="Air" />,
  k4: <Fact big="31" small="Swimming now" />,
  k5: <Fact big="38°" small="Showers" />,
  k6: <Fact big="9 PM" small="Closes" />,
  today: <div {...stylex.props(s.leafBody)}>The big pool is open all day. The sauna opens at noon.</div>,
  tomorrow: <div {...stylex.props(s.leafBody)}>School swimming until 11 AM, so only two lanes are free.</div>,
  f1: <Fact big="25 m" small="Long" />,
  f2: <Fact big="6" small="Lanes" />,
  f3: <Fact big="1.8 m" small="Deep" />,
  logo: <div {...stylex.props(s.leafTitle)}>Harbor Pool</div>,
  join: <Button label="Join" variant="primary" />,
  nav: (
    <div {...stylex.props(s.links)}>
      <span>Classes</span>
      <span>Lanes today</span>
      <span>Prices</span>
      <span>Find us</span>
    </div>
  ),
  welcome: (
    <>
      <div {...stylex.props(s.leafHero)}>Warm water, every day</div>
      <div {...stylex.props(s.leafText)}>Swim before work, bring the children on Saturday, or learn to dive. The first visit is free.</div>
    </>
  ),
};

const FIXED: LeafId[] = ['coach', 'ana', 't1', 't2', 't3', 's1', 's2', 's3', 'price', 'book', 'join', 'nav'];

// ============= DRAWING THE TREE =============

function DrawnPart({node}: {node: Part}) {
  const {props} = node;
  const children = node.children?.map(child => <DrawnPart key={child.id} node={child} />);
  const tag = {'data-part': node.id};
  switch (node.type) {
    case 'Content': {
      const leaf = node.leaf as LeafId;
      return <div {...stylex.props(s.leaf, FIXED.includes(leaf) && s.leafFixed)}>{LEAVES[leaf]}</div>;
    }
    case 'VStack':
      return (
        <VStack {...tag} gap={props.gap} padding={props.padding} align={props.align} justify={props.justify}>
          {children}
        </VStack>
      );
    case 'HStack':
      return (
        <HStack {...tag} gap={props.gap} padding={props.padding} align={props.align} justify={props.justify} wrap={props.isWrapped ? 'wrap' : 'nowrap'}>
          {children}
        </HStack>
      );
    case 'StackItem':
      // The floor is what makes a wrapping row fold instead of squeezing.
      return (
        <StackItem {...tag} size="fill" style={node.id === 'mainFill' ? {minWidth: 240, flexBasis: 240} : {minWidth: 0}}>
          {children}
        </StackItem>
      );
    case 'Grid':
      return (
        <Grid {...tag} gap={props.gap} columns={{minWidth: props.minWidth ?? 150, repeat: 'fill'}}>
          {children}
        </Grid>
      );
    case 'Card':
      return (
        <Card {...tag} padding={props.padding} variant={props.card}>
          {children}
        </Card>
      );
    case 'Section':
      return (
        <Section {...tag} padding={props.padding} variant={props.section}>
          {children}
        </Section>
      );
    case 'Divider':
      return <Divider {...tag} variant="strong" orientation={props.orientation} label={props.label || undefined} />;
  }
}

// ============= MEASURING AND PAINTING =============

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Box extends Rect {
  id: string;
  pad: {t: number; r: number; b: number; l: number};
  gaps: (Rect & {size: number})[];
}

function gapsBetween(children: Rect[], inside: Rect): (Rect & {size: number})[] {
  const out: (Rect & {size: number})[] = [];
  let rowTop = children[0]?.y ?? 0;
  let rowBottom = children[0] ? children[0].y + children[0].h : 0;
  for (let i = 1; i < children.length; i++) {
    const a = children[i - 1];
    const b = children[i];
    if (b.y >= rowBottom - 0.5) {
      const size = b.y - rowBottom;
      if (size > 0.5) out.push({x: inside.x, y: rowBottom, w: inside.w, h: size, size});
      rowTop = b.y;
      rowBottom = b.y + b.h;
    } else {
      const size = b.x - (a.x + a.w);
      rowTop = Math.min(rowTop, b.y);
      rowBottom = Math.max(rowBottom, b.y + b.h);
      if (size > 0.5) out.push({x: a.x + a.w, y: rowTop, w: size, h: Math.max(a.y + a.h, b.y + b.h) - rowTop, size});
    }
  }
  return out;
}

function measure(sheet: HTMLElement, root: Part): Box[] {
  const base = sheet.getBoundingClientRect();
  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    return {x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height};
  };
  const types = new Map(listParts(root).map(entry => [entry.part.id, entry.part.type]));
  return Array.from(sheet.querySelectorAll<HTMLElement>('[data-part]')).map(el => {
    const id = el.dataset.part as string;
    const rect = rectOf(el);
    const style = getComputedStyle(el);
    const pad = {t: parseFloat(style.paddingTop), r: parseFloat(style.paddingRight), b: parseFloat(style.paddingBottom), l: parseFloat(style.paddingLeft)};
    const type = types.get(id);
    const spaced = type === 'VStack' || type === 'HStack' || type === 'Grid';
    const inside = {x: rect.x + pad.l, y: rect.y + pad.t, w: rect.w - pad.l - pad.r, h: rect.h - pad.t - pad.b};
    return {id, ...rect, pad, gaps: spaced ? gapsBetween(Array.from(el.children).map(rectOf), inside) : []};
  });
}

type Paint = 'all' | 'one' | 'none';

function Painted({box, isChosen, hasNumbers}: {box: Box; isChosen: boolean; hasNumbers: boolean}) {
  const {x, y, w, h, pad} = box;
  const midH = Math.max(0, h - pad.t - pad.b);
  const strips = [
    {x, y, w, h: pad.t, size: pad.t},
    {x, y: y + h - pad.b, w, h: pad.b, size: pad.b},
    {x, y: y + pad.t, w: pad.l, h: midH, size: pad.l},
    {x: x + w - pad.r, y: y + pad.t, w: pad.r, h: midH, size: pad.r},
  ].filter(strip => strip.size > 0.5);
  const fits = (strip: Rect) => hasNumbers && strip.w >= 15 && strip.h >= 11;
  return (
    <g opacity={isChosen ? 1 : 0.6}>
      {strips.map((strip, index) => (
        <g key={\`p\${index}\`}>
          <rect x={strip.x} y={strip.y} width={strip.w} height={strip.h} fill="var(--lp-pad-soft)" />
          {fits(strip) && (
            <text x={strip.x + strip.w / 2} y={strip.y + strip.h / 2 + 4} textAnchor="middle" {...stylex.props(s.padText)}>
              {Math.round(strip.size)}
            </text>
          )}
        </g>
      ))}
      {box.gaps.map((gap, index) => (
        <g key={\`g\${index}\`}>
          <rect x={gap.x} y={gap.y} width={gap.w} height={gap.h} fill="var(--lp-gap-soft)" />
          {fits(gap) && (
            <text x={gap.x + gap.w / 2} y={gap.y + gap.h / 2 + 4} textAnchor="middle" {...stylex.props(s.gapText)}>
              {Math.round(gap.size)}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

// ============= PICTURES OF PARTS =============

const thin = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.5} as const;

function PartIcon({type}: {type: PartType}) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...stylex.props(s.partIcon)}>
      {type === 'VStack' && (
        <g fill="currentColor">
          <rect x="2" y="2" width="12" height="3" rx="1" />
          <rect x="2" y="6.5" width="12" height="3" rx="1" />
          <rect x="2" y="11" width="12" height="3" rx="1" />
        </g>
      )}
      {type === 'HStack' && (
        <g fill="currentColor">
          <rect x="2" y="2" width="3" height="12" rx="1" />
          <rect x="6.5" y="2" width="3" height="12" rx="1" />
          <rect x="11" y="2" width="3" height="12" rx="1" />
        </g>
      )}
      {type === 'Grid' && (
        <g fill="currentColor">
          <rect x="2" y="2" width="5.2" height="5.2" rx="1" />
          <rect x="8.8" y="2" width="5.2" height="5.2" rx="1" />
          <rect x="2" y="8.8" width="5.2" height="5.2" rx="1" />
          <rect x="8.8" y="8.8" width="5.2" height="5.2" rx="1" />
        </g>
      )}
      {type === 'Card' && <rect x="2" y="3" width="12" height="10" rx="2.5" {...thin} />}
      {type === 'Section' && <rect x="2" y="2" width="12" height="12" rx="1" strokeDasharray="2.5 2" {...thin} />}
      {type === 'StackItem' && <path d="M2 3v10M14 3v10M4.5 8h7M6.5 6l-2 2 2 2M9.5 6l2 2-2 2" strokeLinecap="round" strokeLinejoin="round" {...thin} />}
      {type === 'Divider' && <path d="M2 8h12" strokeLinecap="round" {...thin} />}
      {type === 'Content' && <circle cx="8" cy="8" r="2" fill="currentColor" />}
    </svg>
  );
}

/** Each screen at thumbnail size. */
const THUMBS: Record<string, ReactNode> = {
  card: (
    <>
      <rect x="16" y="3" width="32" height="34" rx="4" {...thin} />
      <path d="M16 18h32M22 25h14M22 31h8" {...thin} />
    </>
  ),
  media: (
    <>
      <circle cx="14" cy="12" r="6" {...thin} />
      <path d="M26 8h26M26 15h20" {...thin} />
      <circle cx="30" cy="29" r="4" {...thin} />
      <path d="M39 29h13" {...thin} />
    </>
  ),
  list: <path d="M9 7h46M9 20h46M9 33h46M9 13.5h46M9 26.5h46" {...thin} strokeDasharray="0" opacity="1" />,
  grid: (
    <>
      {[8, 25.5, 43].map(x => [5, 22].map(y => <rect key={\`\${x}-\${y}\`} x={x} y={y} width="13" height="13" rx="3" {...thin} />))}
    </>
  ),
  dividers: <path d="M8 8h48M8 20h14M42 20h14M28 20h8M14 29v8M32 29v8M50 29v8" {...thin} />,
  page: (
    <>
      <rect x="8" y="3" width="48" height="34" rx="4" {...thin} />
      <path d="M8 12h48M24 12v25" {...thin} />
    </>
  ),
};

const USES: Record<PartType, string> = {
  VStack: 'Puts things in a column.',
  HStack: 'Puts things in a row.',
  StackItem: 'Takes the space that is left.',
  Grid: 'Fits as many columns as there is room for.',
  Card: 'Holds one thing that stands alone.',
  Section: 'Gives an area its own padding.',
  Divider: 'Separates two things.',
  Content: '',
};

// ============= SETTINGS =============

const STEPS: SpacingStep[] = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10];

function StepSlider({label, kind, value, onChange}: {label: string; kind: 'pad' | 'gap'; value: SpacingStep; onChange: (value: SpacingStep) => void}) {
  return (
    <div {...stylex.props(s.control)}>
      <span {...stylex.props(s.controlName)}>
        <span {...stylex.props(s.key, kind === 'pad' ? s.keyPad : s.keyGap)} />
        {label}
      </span>
      <Slider label={label} isLabelHidden min={0} max={STEPS.length - 1} step={1} valueDisplay="text" formatValue={(index: number) => \`\${STEPS[index] * 4}px\`} value={STEPS.indexOf(value)} onChange={(index: number) => onChange(STEPS[index])} />
    </div>
  );
}

function Segments({label, value, options, onChange}: {label: string; value: string; options: [string, string][]; onChange: (value: string) => void}) {
  return (
    <div {...stylex.props(s.control)}>
      <span {...stylex.props(s.controlName)}>{label}</span>
      <SegmentedControl label={label} layout="fill" value={value} onChange={onChange}>
        {options.map(option => (
          <SegmentedControlItem key={option[0]} value={option[0]} label={option[1]} />
        ))}
      </SegmentedControl>
    </div>
  );
}

const ROW_ALIGN: [string, string][] = [
  ['start', 'Top'],
  ['center', 'Middle'],
  ['end', 'Bottom'],
];
const COLUMN_ALIGN = [
  {value: 'stretch', label: 'Fill'},
  {value: 'start', label: 'Left'},
  {value: 'center', label: 'Middle'},
  {value: 'end', label: 'Right'},
];

interface SettingsProps {
  node: Part;
  box: Box | null;
  isUnder: boolean;
  onEdit: (patch: PartProps) => void;
}

function Settings({node, box, isUnder, onEdit}: SettingsProps) {
  const {props, type} = node;
  return (
    <aside aria-label="Settings" {...stylex.props(s.settings, isUnder && s.settingsUnder)}>
      <div>
        <Heading level={2} xstyle={s.partTitle}>
          {type}
        </Heading>
        <p {...stylex.props(s.partUse)}>{USES[type]}</p>
        {box && (
          <div {...stylex.props(s.model)}>
            <span {...stylex.props(s.modelSide, s.modelTop)}>{Math.round(box.pad.t)}</span>
            <span {...stylex.props(s.modelSide, s.modelLeft)}>{Math.round(box.pad.l)}</span>
            <span {...stylex.props(s.modelInner)}>
              {Math.round(box.w - box.pad.l - box.pad.r)} × {Math.round(box.h - box.pad.t - box.pad.b)}
            </span>
            <span {...stylex.props(s.modelSide, s.modelRight)}>{Math.round(box.pad.r)}</span>
            <span {...stylex.props(s.modelSide, s.modelBottom)}>{Math.round(box.pad.b)}</span>
          </div>
        )}
      </div>
      <div {...stylex.props(s.controls)}>
        {props.padding !== undefined && <StepSlider label="Padding" kind="pad" value={props.padding} onChange={padding => onEdit({padding})} />}
        {props.gap !== undefined && <StepSlider label="Gap" kind="gap" value={props.gap} onChange={gap => onEdit({gap})} />}
        {type === 'HStack' && <Segments label="Line up" value={props.align === 'stretch' ? 'start' : (props.align ?? 'start')} options={ROW_ALIGN} onChange={value => onEdit({align: value as Align})} />}
        {type === 'VStack' && <Selector label="Across" width="100%" value={props.align ?? 'stretch'} options={COLUMN_ALIGN} onChange={value => onEdit({align: value as Align})} />}
        {type === 'HStack' && (
          <>
            <Selector
              label="Along the row"
              width="100%"
              value={props.justify ?? 'start'}
              onChange={value => onEdit({justify: value as Justify})}
              options={[
                {value: 'start', label: 'Start'},
                {value: 'center', label: 'Center'},
                {value: 'end', label: 'End'},
                {value: 'between', label: 'Pushed apart'},
              ]}
            />
            <Switch label="Wrap when it runs out of room" labelPosition="start" labelSpacing="spread" width="100%" size="sm" value={props.isWrapped ?? false} onChange={isWrapped => onEdit({isWrapped})} />
          </>
        )}
        {type === 'Grid' && <Slider label="Narrowest column" min={100} max={260} step={10} valueDisplay="text" formatValue={(value: number) => \`\${value}px\`} value={props.minWidth ?? 150} onChange={(minWidth: number) => onEdit({minWidth})} />}
        {type === 'Card' && (
          <Segments
            label="Look"
            value={props.card ?? 'default'}
            options={[
              ['default', 'Plain'],
              ['muted', 'Gray'],
              ['teal', 'Teal'],
            ]}
            onChange={value => onEdit({card: value as CardVariant})}
          />
        )}
        {type === 'Section' && (
          <Segments
            label="Look"
            value={props.section ?? 'transparent'}
            options={[
              ['transparent', 'Clear'],
              ['muted', 'Gray'],
            ]}
            onChange={value => onEdit({section: value as SectionVariant})}
          />
        )}
        {type === 'Divider' && props.orientation === 'horizontal' && <TextInput label="Label" width="100%" value={props.label ?? ''} placeholder="None" onChange={label => onEdit({label})} />}
        {(type === 'StackItem' || (type === 'Divider' && props.orientation === 'vertical')) && (
          <Text type="body" color="secondary">
            {type === 'StackItem' ? 'Nothing to set. Drag the page wider and only this part grows.' : 'Nothing to set. It is as tall as the row it is in.'}
          </Text>
        )}
      </div>
    </aside>
  );
}

// ============= PAGE =============

const MIN_WIDTH = 260;
const MAX_WIDTH = 760;
const clampWidth = (width: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));

function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill="var(--color-accent)" />
      <rect x="8" y="8" width="7" height="18" rx="2" fill="var(--color-on-accent)" />
      <rect x="19" y="8" width="7" height="7" rx="2" fill="var(--color-on-accent)" />
      <rect x="19" y="19" width="7" height="7" rx="2" fill="var(--color-on-accent)" />
      <path d="M17 7v20" stroke="var(--lp-gap)" strokeWidth="2" />
    </svg>
  );
}

export default function LayoutPrimitivesGallery() {
  const [screenId, setScreenId] = useState('card');
  const [trees, setTrees] = useState(START_TREES);
  const [chosen, setChosen] = useState('body');
  const [hovered, setHovered] = useState<string | null>(null);
  const [paint, setPaint] = useState<Paint>('all');
  const [width, setWidth] = useState(SCREENS[0].width);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [shownWidth, setShownWidth] = useState(width);
  const isUnder = useMediaQuery('(max-width: 1119px)');
  const isPhone = useMediaQuery('(max-width: 799px)');
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{x: number; width: number} | null>(null);

  const tree = trees[screenId];
  const node = findPart(tree, chosen) ?? tree;
  const parts = useMemo(() => listParts(tree), [tree]);
  const code = useMemo(() => toCode(tree, node.id), [tree, node.id]);
  const box = boxes.find(entry => entry.id === node.id) ?? null;
  const hoverBox = hovered && hovered !== node.id ? boxes.find(entry => entry.id === hovered) : null;

  const read = useCallback(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const next = measure(sheet, tree);
    setBoxes(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    setShownWidth(Math.round(sheet.getBoundingClientRect().width));
  }, [tree]);

  useLayoutEffect(() => {
    read();
    if (!sheetRef.current) return;
    const observer = new ResizeObserver(read);
    observer.observe(sheetRef.current);
    return () => observer.disconnect();
  }, [read]);

  const open = (screen: Screen) => {
    setScreenId(screen.id);
    setChosen(screen.focus);
    setWidth(screen.width);
    setHovered(null);
  };

  const onDragStart = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {x: event.clientX, width: shownWidth};
  };
  const onDrag = (event: PointerEvent<HTMLDivElement>) => {
    // The page is centered, so each pixel of travel moves both edges.
    if (dragRef.current) setWidth(clampWidth(dragRef.current.width + (event.clientX - dragRef.current.x) * 2));
  };
  const onHandleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0;
    if (!step) return;
    event.preventDefault();
    setWidth(clampWidth(shownWidth + step));
  };

  const settings = <Settings node={node} box={box} isUnder={isUnder} onEdit={patch => setTrees(current => ({...current, [screenId]: editPart(current[screenId], node.id, patch)}))} />;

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
                  Layout primitives
                </Heading>
              </div>
              <div {...stylex.props(s.paint)}>
                <SegmentedControl label="Show spacing" layout={isPhone ? 'fill' : 'hug'} value={paint} onChange={value => setPaint(value as Paint)}>
                  <SegmentedControlItem value="all" label="All spacing" />
                  <SegmentedControlItem value="one" label="Chosen part" />
                  <SegmentedControlItem value="none" label="None" />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.headEnd)}>
                <IconButton
                  label="Put this screen back"
                  tooltip="Put this screen back"
                  variant="ghost"
                  icon={<Icon icon={RotateCcwIcon} size="sm" />}
                  isDisabled={tree === START_TREES[screenId]}
                  onClick={() => setTrees(current => ({...current, [screenId]: START_TREES[screenId]}))}
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.rail)}>
                <nav aria-label="Screens" {...stylex.props(s.screens)}>
                  {SCREENS.map(screen => (
                    <button key={screen.id} type="button" aria-current={screen.id === screenId} onClick={() => open(screen)} {...stylex.props(s.screen, screen.id === screenId && s.screenOn)}>
                      <svg width="64" height="40" viewBox="0 0 64 40" aria-hidden="true">
                        {THUMBS[screen.id]}
                      </svg>
                      {screen.name}
                    </button>
                  ))}
                </nav>
                <ul aria-label="Parts" {...stylex.props(s.parts)}>
                  {parts.map(({part: entry, depth}) => (
                    <li key={entry.id}>
                      {entry.type === 'Content' ? (
                        <span {...stylex.props(s.partRow, s.partDepth(depth), s.partQuiet)}>
                          <PartIcon type="Content" />
                          {LEAF_NAMES[entry.leaf as LeafId]}
                        </span>
                      ) : (
                        <button
                          type="button"
                          aria-pressed={entry.id === node.id}
                          onClick={() => setChosen(entry.id)}
                          onPointerEnter={() => setHovered(entry.id)}
                          onPointerLeave={() => setHovered(null)}
                          {...stylex.props(s.partRow, s.partDepth(depth), entry.id === node.id && s.partOn)}>
                          <PartIcon type={entry.type} />
                          {entry.type}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div {...stylex.props(s.main)}>
                <div {...stylex.props(s.desk)}>
                  <div {...stylex.props(s.sheetBox, s.sheetWidth(width))}>
                    <div aria-hidden="true" {...stylex.props(s.widthLine)}>
                      <span {...stylex.props(s.widthRule)} />
                      {shownWidth}px wide
                      <span {...stylex.props(s.widthRule)} />
                    </div>
                    <div
                      ref={sheetRef}
                      onClick={event => {
                        const hit = (event.target as HTMLElement).closest<HTMLElement>('[data-part]');
                        if (hit?.dataset.part) setChosen(hit.dataset.part);
                      }}
                      {...stylex.props(s.sheet)}>
                      <DrawnPart node={tree} />
                      <svg aria-hidden="true" {...stylex.props(s.paintLayer)}>
                        {paint === 'all' && boxes.filter(entry => entry.id !== node.id).map(entry => <Painted key={entry.id} box={entry} isChosen={false} hasNumbers={false} />)}
                        {paint !== 'none' && box && <Painted box={box} isChosen hasNumbers />}
                        {hoverBox && <rect x={hoverBox.x + 0.5} y={hoverBox.y + 0.5} width={hoverBox.w - 1} height={Math.max(1, hoverBox.h - 1)} fill="var(--lp-pick-soft)" stroke="var(--lp-pick)" strokeDasharray="4 3" />}
                        {box && <rect x={box.x + 1} y={box.h < 4 ? box.y - 2 : box.y + 1} width={Math.max(2, box.w - 2)} height={Math.max(4, box.h - 2)} fill="none" stroke="var(--lp-pick)" strokeWidth="2" />}
                      </svg>
                    </div>
                    {!isPhone && (
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Page width"
                        aria-valuemin={MIN_WIDTH}
                        aria-valuemax={MAX_WIDTH}
                        aria-valuenow={shownWidth}
                        onPointerDown={onDragStart}
                        onPointerMove={onDrag}
                        onPointerUp={() => {
                          dragRef.current = null;
                        }}
                        onKeyDown={onHandleKey}
                        {...stylex.props(s.handle)}>
                        <span {...stylex.props(s.grip)} />
                      </div>
                    )}
                  </div>
                </div>
                {isUnder && settings}
                <div {...stylex.props(s.code)}>
                  <CodeBlock code={code.code} language="tsx" hasCopyButton hasLanguageLabel={false} highlightLines={code.hit} width="100%" />
                </div>
              </div>

              {!isUnder && settings}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};