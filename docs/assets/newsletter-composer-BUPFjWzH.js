var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Newsletter Block Composer: "Galley" builds one issue of an email letter.
 *
 * Frame: header | blocks and outline (LayoutPanel start, 236px) | the letter
 * on a canvas (LayoutContent) | settings (LayoutPanel end, 304px).
 *
 * Interaction contract:
 * - The letter is the document. Click a block to select it; type in it or in
 *   the settings panel. Both write to the same state on every keystroke.
 * - Blocks are added after the selected one, between any two with the + line,
 *   or by dragging a tile in. The handle drags to reorder.
 * - Alt+Up/Down moves the selected block, Delete removes it, Esc lets go.
 *   Cmd/Ctrl+Z undoes; typing in one field counts as one step.
 * - Nothing selected shows the settings for the whole issue.
 * - Scheduling is held back until the listed problems are fixed.
 *
 * Responsive contract:
 * - >=1180px: all three columns.
 * - 860-1179px: canvas and settings; blocks open from the Add button.
 * - <860px: canvas only. A bottom bar opens blocks and settings as sheets and
 *   holds the actions for the selected block.
 *
 * Container policy: the letter is the only raised surface.
 * Fixture policy: fixed dates, artwork drawn as inline SVG, no network.
 */

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  AlignCenterIcon,
  AlignLeftIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  GripVerticalIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  RedoIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  SunIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UndoIcon,
} from 'lucide-react';

// ============= DOCUMENT MODEL =============

type Align = 'start' | 'center';
type Tone = 'plain' | 'tint';
type ArtId = 'cove' | 'mussels' | 'fire' | 'tides';

interface Base {
  id: string;
  tone: Tone;
}
type Block = Base &
  (
    | {type: 'masthead'; title: string; tagline: string}
    | {type: 'heading'; text: string; size: 'l' | 'm' | 's'; align: Align}
    | {type: 'text'; text: string; align: Align}
    | {type: 'image'; art: ArtId; alt: string; caption: string}
    | {type: 'article'; art: ArtId; title: string; blurb: string; linkText: string; link: string}
    | {type: 'quote'; text: string; by: string}
    | {type: 'button'; label: string; url: string; align: Align; look: 'solid' | 'outline'}
    | {type: 'divider'; look: 'line' | 'wave' | 'space'}
    | {type: 'footer'; address: string}
  );
type BlockType = Block['type'];

interface Issue {
  name: string;
  subject: string;
  preheader: string;
  accent: string;
  face: 'serif' | 'sans';
  audience: string;
}
interface Doc {
  issue: Issue;
  blocks: Block[];
}

const ACCENTS = [
  {id: 'kelp', label: 'Kelp', color: 'light-dark(#1F5C57, #86CFC4)'},
  {id: 'ember', label: 'Ember', color: 'light-dark(#A8431F, #FFAE8A)'},
  {id: 'ink', label: 'Ink', color: 'light-dark(#25406B, #A5C1F2)'},
  {id: 'plum', label: 'Plum', color: 'light-dark(#74335C, #E9A9CF)'},
];

const AUDIENCES = [
  {value: 'all', label: 'Everyone (2,418)'},
  {value: 'paid', label: 'Paying readers (506)'},
  {value: 'coast', label: 'West coast (871)'},
];
const AUDIENCE_SIZE: Record<string, string> = {all: '2,418', paid: '506', coast: '871'};

const START: Doc = {
  issue: {
    name: 'Issue 31',
    subject: 'Mussels, driftwood and a very low tide',
    preheader: 'Sunday is the lowest tide until October. Here is how to use it.',
    accent: 'kelp',
    face: 'serif',
    audience: 'all',
  },
  blocks: [
    {id: 'b1', type: 'masthead', tone: 'plain', title: 'Low Tide', tagline: 'Issue 31, July 3'},
    {id: 'b2', type: 'image', tone: 'plain', art: 'cove', alt: 'A small boat in Skerry Cove at sunset', caption: 'Skerry Cove, an hour before low water'},
    {id: 'b3', type: 'heading', tone: 'plain', text: 'Sunday is the lowest tide until October', size: 'l', align: 'start'},
    {
      id: 'b4',
      type: 'text',
      tone: 'plain',
      align: 'start',
      text: 'At 7:12 on Sunday morning the sea will pull back further than it has all year. Rocks that stay hidden for months will be dry for about forty minutes, and the mussels on them are the best you will eat this summer.\\n\\nBring a bucket, a knife and someone who can read a tide table.',
    },
    {id: 'b5', type: 'image', tone: 'plain', art: 'tides', alt: '', caption: 'Water level at Skerry Cove, Sunday, July 5'},
    {
      id: 'b6',
      type: 'article',
      tone: 'plain',
      art: 'mussels',
      title: 'Mussels over a driftwood fire',
      blurb: 'One pan, one lemon, half a loaf of bread. They are done when they open, which takes about four minutes.',
      linkText: 'Read the recipe',
      link: 'https://lowtide.example/mussels',
    },
    {id: 'b7', type: 'quote', tone: 'tint', text: 'Never turn your back on the sea, and never leave before the bread is gone.', by: 'Agnes Moe, harbor pilot'},
    {id: 'b8', type: 'button', tone: 'plain', label: 'Find the tide times near you', url: 'https://lowtide.example/tides', align: 'center', look: 'solid'},
    {id: 'b9', type: 'footer', tone: 'plain', address: 'Low Tide, 4 Harbor Row, Skerry Bay'},
  ],
};

const TYPE_NAMES: Record<BlockType, string> = {
  masthead: 'Masthead',
  heading: 'Heading',
  text: 'Text',
  image: 'Image',
  article: 'Article',
  quote: 'Quote',
  button: 'Button',
  divider: 'Divider',
  footer: 'Footer',
};
const PALETTE: BlockType[] = ['heading', 'text', 'image', 'article', 'quote', 'button', 'divider', 'footer'];

const ART_NAMES: Record<ArtId, string> = {cove: 'Cove', mussels: 'Mussels', fire: 'Fire', tides: 'Tides'};

function makeBlock(type: BlockType, id: string): Block {
  const base = {id, tone: 'plain' as const};
  switch (type) {
    case 'masthead':
      return {...base, type, title: 'Low Tide', tagline: 'Issue 31, July 3'};
    case 'heading':
      return {...base, type, text: 'New heading', size: 'm', align: 'start'};
    case 'text':
      return {...base, type, text: 'Write something here.', align: 'start'};
    case 'image':
      return {...base, type, art: 'fire', alt: '', caption: ''};
    case 'article':
      return {...base, type, art: 'fire', title: 'Article title', blurb: 'One or two sentences about it.', linkText: 'Read more', link: ''};
    case 'quote':
      return {...base, type, text: 'A line worth repeating.', by: 'Who said it', tone: 'tint'};
    case 'button':
      return {...base, type, label: 'Read more', url: '', align: 'center', look: 'solid'};
    case 'divider':
      return {...base, type, look: 'wave'};
    case 'footer':
      return {...base, type, address: 'Low Tide, 4 Harbor Row, Skerry Bay'};
  }
}

function summary(block: Block): string {
  switch (block.type) {
    case 'masthead':
    case 'article':
      return block.title || TYPE_NAMES[block.type];
    case 'heading':
    case 'text':
    case 'quote':
      return block.text.split('\\n')[0] || TYPE_NAMES[block.type];
    case 'image':
      return block.caption || 'Image';
    case 'button':
      return block.label || 'Button';
    default:
      return TYPE_NAMES[block.type];
  }
}

const isUrl = (value: string) => /^https:\\/\\/[^\\s.]+\\.[^\\s]+$/.test(value.trim());

interface Problem {
  blockId: string | null;
  title: string;
  detail: string;
}
function findProblems({issue, blocks}: Doc): Problem[] {
  const found: Problem[] = [];
  if (!issue.subject.trim()) found.push({blockId: null, title: 'No subject line', detail: 'Write one in the issue settings.'});
  blocks.forEach(block => {
    if (block.type === 'image' && !block.alt.trim()) {
      found.push({blockId: block.id, title: 'Image has no description', detail: 'Readers who cannot see it get nothing.'});
    }
    if (block.type === 'button' && !isUrl(block.url)) {
      found.push({blockId: block.id, title: \`“\${block.label || 'Button'}” goes nowhere\`, detail: 'Add an address that starts with https://.'});
    }
    if (block.type === 'article' && !isUrl(block.link)) {
      found.push({blockId: block.id, title: \`“\${block.title || 'Article'}” has no link\`, detail: 'Add an address that starts with https://.'});
    }
  });
  if (!blocks.some(block => block.type === 'footer')) {
    found.push({blockId: null, title: 'No footer', detail: 'Letters need an address and an unsubscribe link.'});
  }
  return found;
}

// ============= STYLES =============

const TOKENS = {
  '--color-accent': 'light-dark(#8E2C62, #F0A3CB)',
  '--color-text-accent': 'light-dark(#8E2C62, #F0A3CB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0C26)',
  '--color-accent-muted': 'light-dark(rgba(142, 44, 98, 0.08), rgba(240, 163, 203, 0.14))',
  '--galley-canvas': 'light-dark(#EFEDEE, #131314)',
  '--galley-tools': 'light-dark(#2A2027, #EFE6EB)',
  '--galley-tools-ink': 'light-dark(#FFFFFF, #2A2027)',
  '--galley-tools-hover': 'light-dark(rgba(255, 255, 255, 0.16), rgba(42, 32, 39, 0.12))',
  '--galley-warn': 'light-dark(#8A5200, #F5B957)',
  '--galley-warn-soft': 'light-dark(#FDF0D9, #3F3118)',
  // The letter's own palette. It follows the color-scheme set on the paper,
  // so "preview in dark" flips the letter without touching the editor.
  '--mail-paper': 'light-dark(#FFFEFB, #1C1E1D)',
  '--mail-ink': 'light-dark(#1E2524, #ECEFEA)',
  '--mail-soft': 'light-dark(#5B6664, #A9B3B0)',
  '--mail-line': 'light-dark(#DDE1DC, #393D3B)',
  '--mail-on-accent': 'light-dark(#FFFFFF, #10201E)',
} as CSSProperties;

const FACES = {
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  sans: 'var(--font-family-body)',
};

const PHONE = '@media (max-width: 859px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const QUIET = 'var(--color-text-secondary)';
const HAIR = 'var(--color-border)';

const s = stylex.create({
  root: {height: '100dvh', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-primary)', backgroundColor: 'var(--color-background-surface)'},
  grow: {flexGrow: 1},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: QUIET, fontSize: 13, lineHeight: '18px'},

  // ---- header ----
  header: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) auto'},
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingInline: {default: 18, [PHONE]: 14},
  },
  headGroup: {display: 'flex', alignItems: 'center', gap: 10, minWidth: 0},
  headEnd: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8},
  headMiddle: {display: {default: 'flex', [PHONE]: 'none'}, alignItems: 'center', gap: 6},
  issueName: {
    maxWidth: '100%',
    minWidth: 60,
    height: 32,
    boxSizing: 'border-box',
    paddingInline: 8,
    marginInlineStart: -4,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'transparent', ':hover': HAIR, ':focus': 'var(--color-accent)'},
    borderRadius: 8,
    font: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: '-0.01em',
    color: 'inherit',
    backgroundColor: 'transparent',
    outline: 'none',
  },
  saved: {color: QUIET, fontSize: 13, whiteSpace: 'nowrap', display: {default: 'inline', '@media (max-width: 1023px)': 'none'}},
  wideOnly: {display: {default: 'inline-flex', '@media (max-width: 1023px)': 'none'}},
  problemButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    font: 'inherit',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    color: 'var(--galley-warn)',
    backgroundColor: 'var(--galley-warn-soft)',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  problemList: {margin: 0, padding: 6, listStyle: 'none'},
  problem: {
    display: 'block',
    width: '100%',
    paddingInline: 12,
    paddingBlock: 9,
    borderWidth: 0,
    borderRadius: 10,
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  problemTitle: {display: 'block', fontWeight: 600},

  // ---- left panel ----
  side: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', paddingInline: 14, paddingBlock: 16, boxSizing: 'border-box'},
  sideTitle: {fontSize: 13, lineHeight: '18px', fontWeight: 600, marginBottom: 8, paddingInline: 2},
  tiles: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8},
  tilesWide: {gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'},
  tile: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    paddingTop: 12,
    paddingBottom: 8,
    paddingInline: 4,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: HAIR, ':hover': 'var(--color-accent)'},
    borderRadius: 12,
    font: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-accent-muted)'},
    cursor: {default: 'grab', ':active': 'grabbing'},
    outline: FOCUS,
    outlineOffset: 2,
  },
  outline: {margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1},
  outlineTitle: {marginTop: 24},
  outlineRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: '100%',
    height: 32,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 8,
    font: 'inherit',
    fontSize: 13,
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: -2,
  },
  outlineOn: {
    fontWeight: 600,
    color: 'var(--color-text-accent)',
    backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
  },
  warnDot: {width: 7, height: 7, marginInlineStart: 'auto', borderRadius: 'var(--radius-full)', backgroundColor: 'var(--galley-warn)', flexShrink: 0},

  // ---- canvas ----
  canvas: {
    height: '100%',
    overflowX: 'hidden',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    backgroundColor: 'var(--galley-canvas)',
    paddingInline: {default: 40, [PHONE]: 0},
    paddingTop: {default: 24, [PHONE]: 0},
    paddingBottom: 72,
    boxSizing: 'border-box',
  },
  stage: (width: number) => ({
    width: '100%',
    maxWidth: width,
    marginInline: 'auto',
    transitionProperty: 'max-width',
    transitionDuration: {default: '220ms', [CALM]: '0ms'},
  }),
  inboxLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 56,
    marginBottom: {default: 20, [PHONE]: 0},
    paddingInline: 16,
    boxSizing: 'border-box',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: HAIR, ':hover': 'var(--color-border-emphasized)'},
    borderInlineWidth: {default: 1, [PHONE]: 0},
    borderRadius: {default: 14, [PHONE]: 0},
    font: 'inherit',
    textAlign: 'start',
    color: 'inherit',
    backgroundColor: 'var(--color-background-surface)',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  inboxOn: {borderColor: 'var(--color-accent)', boxShadow: '0 0 0 1px var(--color-accent)'},
  inboxText: {minWidth: 0, flexGrow: 1},
  inboxTop: {display: 'flex', gap: 8, fontSize: 13, lineHeight: '18px'},
  sender: {display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 'var(--radius-full)', flexShrink: 0},
  paper: {
    position: 'relative',
    color: 'var(--mail-ink)',
    backgroundColor: 'var(--mail-paper)',
    borderRadius: {default: 6, [PHONE]: 0},
    boxShadow: 'var(--shadow-med)',
    paddingBlock: 8,
  },

  // ---- block frame ----
  frame: {
    position: 'relative',
    outline: 'none',
    cursor: 'pointer',
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 4,
      pointerEvents: 'none',
      boxShadow: 'none',
    },
    ':hover::after': {boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--color-accent) 45%, transparent)'},
    ':focus-visible::after': {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  },
  frameOn: {
    zIndex: 3,
    cursor: 'default',
    '::after': {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
    ':hover::after': {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  },
  frameDragged: {opacity: 0.35},
  tint: {backgroundColor: 'color-mix(in srgb, var(--mail-accent) 9%, var(--mail-paper))'},
  pad: {paddingInline: 48, paddingBlock: 12},
  padNarrow: {paddingInline: 24},
  tools: {
    position: 'absolute',
    // Outside the paper, so it never covers the block above.
    insetInlineStart: 'calc(100% + 4px)',
    top: 0,
    zIndex: 4,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: 34,
    padding: 3,
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-full)',
    color: 'var(--galley-tools-ink)',
    backgroundColor: 'var(--galley-tools)',
    boxShadow: 'var(--shadow-med)',
  },
  tool: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    color: 'inherit',
    backgroundColor: {default: 'transparent', ':hover': 'var(--galley-tools-hover)'},
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.35},
    outline: {default: 'none', ':focus-visible': '2px solid currentColor'},
    outlineOffset: -3,
  },
  grip: {cursor: {default: 'grab', ':active': 'grabbing'}},
  gap: {
    position: 'absolute',
    insetInline: 0,
    bottom: -10,
    zIndex: 2,
    height: 20,
    display: {default: 'flex', '@media (hover: none)': 'none'},
    alignItems: 'center',
    justifyContent: 'center',
    opacity: {default: 0, ':hover': 1, ':focus-within': 1},
    transitionProperty: 'opacity',
    transitionDuration: {default: '120ms', [CALM]: '0ms'},
  },
  gapLine: {position: 'absolute', insetInline: 0, top: 9, height: 2, backgroundColor: 'var(--color-accent)'},
  gapButton: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  drop: {position: 'absolute', insetInline: 0, zIndex: 5, height: 3, borderRadius: 2, backgroundColor: 'var(--color-accent)', pointerEvents: 'none'},
  dropBefore: {top: -2},
  dropAfter: {bottom: -2},

  // ---- letter type ----
  masthead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingBlock: 20},
  mastTitle: {fontSize: 30, lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--mail-accent)'},
  mastTag: {fontFamily: 'var(--font-family-body)', fontSize: 13, color: 'var(--mail-soft)'},
  headL: {fontSize: 36, lineHeight: '42px', fontWeight: 700, letterSpacing: '-0.02em'},
  headLNarrow: {fontSize: 30, lineHeight: '36px'},
  headM: {fontSize: 26, lineHeight: '33px', fontWeight: 700, letterSpacing: '-0.015em'},
  headS: {fontSize: 19, lineHeight: '27px', fontWeight: 700},
  body: {fontSize: 17, lineHeight: '28px'},
  center: {textAlign: 'center'},
  art: {display: 'block', width: '100%', height: 'auto', borderRadius: 4},
  caption: {marginTop: 8, fontFamily: 'var(--font-family-body)', fontSize: 13, lineHeight: '18px', color: 'var(--mail-soft)'},
  article: {display: 'grid', gridTemplateColumns: '176px minmax(0, 1fr)', columnGap: 22, alignItems: 'center'},
  articleNarrow: {gridTemplateColumns: 'minmax(0, 1fr)', rowGap: 14},
  articleArt: {display: 'block', width: '100%', aspectRatio: '1 / 1', borderRadius: 4},
  articleArtNarrow: {aspectRatio: '2 / 1'},
  articleBlurb: {marginTop: 6, fontSize: 16, lineHeight: '25px'},
  articleLink: {marginTop: 8, fontFamily: 'var(--font-family-body)', fontSize: 14, fontWeight: 600, color: 'var(--mail-accent)', textDecoration: 'underline', textUnderlineOffset: 3},
  quote: {paddingBlock: 28},
  quoteText: {fontSize: 23, lineHeight: '33px', fontStyle: 'italic'},
  quoteBy: {marginTop: 10, fontFamily: 'var(--font-family-body)', fontSize: 14, color: 'var(--mail-soft)'},
  cta: {
    display: 'inline-block',
    paddingInline: 24,
    paddingBlock: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--mail-accent)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
  },
  ctaSolid: {color: 'var(--mail-on-accent)', backgroundColor: 'var(--mail-accent)'},
  ctaOutline: {color: 'var(--mail-accent)'},
  rule: {height: 1, backgroundColor: 'var(--mail-line)', marginBlock: 12},
  wave: {display: 'block', marginInline: 'auto', marginBlock: 8, color: 'var(--mail-accent)'},
  space: {height: 32},
  foot: {paddingBlock: 24, fontFamily: 'var(--font-family-body)', fontSize: 13, lineHeight: '20px', color: 'var(--mail-soft)', textAlign: 'center'},
  footLink: {textDecoration: 'underline', textUnderlineOffset: 2},
  empty: {paddingBlock: 72, textAlign: 'center', fontFamily: 'var(--font-family-body)', color: 'var(--mail-soft)'},

  // Text and textarea share one grid cell, so the field grows with the text.
  edit: {display: 'grid'},
  editGhost: {gridArea: '1 / 1', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', visibility: 'hidden'},
  editShown: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  editField: {
    gridArea: '1 / 1',
    width: '100%',
    height: '100%',
    padding: 0,
    margin: 0,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    overflow: 'hidden',
    font: 'inherit',
    letterSpacing: 'inherit',
    textAlign: 'inherit',
    color: 'inherit',
    caretColor: 'var(--color-accent)',
    backgroundColor: 'transparent',
    overflowWrap: 'anywhere',
  },

  // ---- settings ----
  inspector: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  inspectorHead: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 18, flexShrink: 0},
  inspectorTitle: {fontSize: 15, lineHeight: '22px', fontWeight: 600},
  fields: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', gap: 18, paddingInline: 18, paddingTop: 4, paddingBottom: 20},
  fieldLabel: {fontSize: 14, color: QUIET, marginBottom: 6},
  swatches: {display: 'flex', gap: 10},
  swatch: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    color: 'var(--color-background-surface)',
    backgroundColor: color,
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  }),
  artPicker: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8},
  artOption: {
    padding: 0,
    aspectRatio: '1 / 1',
    overflow: 'hidden',
    borderWidth: 0,
    borderRadius: 10,
    cursor: 'pointer',
    outline: FOCUS,
    outlineOffset: 2,
  },
  artOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  artThumb: {display: 'block', width: '100%', height: '100%'},
  meter: {display: 'flex', alignItems: 'center', gap: 8, marginTop: 8},
  meterTrack: {position: 'relative', flexGrow: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  meterFill: (percent: number, color: string) => ({width: \`\${percent}%\`, height: '100%', backgroundColor: color}),
  barActions: {display: 'flex', flexShrink: 0},
  bottomBar: {display: 'flex', alignItems: 'center', gap: 8, paddingInline: 14, paddingBlock: 10},
  sheetBody: {paddingInline: 16, paddingBottom: 24},
});

// ============= ARTWORK =============

/** Four small scenes. Pictures keep their own colors in both schemes. */
function Art({art, xstyle, label}: {art: ArtId; xstyle?: stylex.StyleXStyles; label?: string}) {
  const clip = useId();
  return (
    <svg
      viewBox="0 0 600 300"
      preserveAspectRatio="xMidYMid slice"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...stylex.props(xstyle)}>
      <clipPath id={clip}>
        <rect width="600" height="300" />
      </clipPath>
      <g clipPath={\`url(#\${clip})\`}>
        {art === 'cove' && (
          <>
            <rect width="600" height="300" fill="#F6DDBB" />
            <rect y="70" width="600" height="60" fill="#F3C99B" />
            <rect y="120" width="600" height="50" fill="#EDB183" />
            <circle cx="336" cy="152" r="46" fill="#DE6B48" />
            <path d="M0 122c44-26 96-34 132-8 24 17 58 18 84 46H0z" fill="#35595B" />
            <path d="M600 96c-46-10-84 2-112 26-22 18-52 20-76 38h188z" fill="#24484C" />
            <rect y="158" width="600" height="142" fill="#2F6E72" />
            <path d="M284 166h104M296 176h80M306 186h58M316 196h36" stroke="#F0A987" strokeWidth="4" strokeLinecap="round" />
            <path d="M0 204c60-12 120 10 190 2s140-14 220 0 130 4 190-6v100H0z" fill="#3F8586" />
            <path d="M0 246c80-14 150 8 230 0s160-12 240 2 90 2 130-4v56H0z" fill="#69A9A0" />
            <path d="M0 280c90-10 170 6 270 0s210-8 330 2v18H0z" fill="#E9D8B4" />
            <path d="M176 222h62l-9 15h-44z" fill="#7A2F22" />
            <path d="M206 218v-46l26 40z" fill="#FBF3E2" />
            <path d="M203 218v-34l-18 30z" fill="#EBD9BC" />
          </>
        )}
        {art === 'tides' && (
          <>
            <rect width="600" height="300" fill="#E3EDE8" />
            <g stroke="#BCD0C9" strokeWidth="1.5">
              <path d="M40 70h520M40 130h520M40 190h520" />
            </g>
            <path d="M40 104C90 60 120 66 160 130s70 112 104 112 66-60 104-120 74-76 116-38 56 76 76 92v64H40z" fill="#8FBFB6" opacity="0.65" />
            <path d="M40 104C90 60 120 66 160 130s70 112 104 112 66-60 104-120 74-76 116-38 56 76 76 92" fill="none" stroke="#1F5C57" strokeWidth="5" strokeLinecap="round" />
            <path d="M264 242V92" stroke="#C4532E" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
            <circle cx="264" cy="242" r="10" fill="#C4532E" stroke="#E3EDE8" strokeWidth="4" />
            <g fontFamily="var(--font-family-body)" textAnchor="middle">
              <text x="264" y="56" fontSize="26" fontWeight="700" fill="#A8431F">
                7:12 AM
              </text>
              <text x="264" y="80" fontSize="16" fill="#1E2524">
                lowest, 0.2 ft
              </text>
              <g fontSize="15" fill="#48605B">
                <text x="70" y="286">1 AM</text>
                <text x="264" y="286">7 AM</text>
                <text x="430" y="286">1 PM</text>
                <text x="536" y="286">5 PM</text>
              </g>
            </g>
          </>
        )}
        {art === 'mussels' && (
          <>
            <rect width="600" height="300" fill="#D9A15F" />
            <ellipse cx="300" cy="150" rx="196" ry="138" fill="#B47A3E" />
            <ellipse cx="300" cy="144" rx="186" ry="130" fill="#26343A" />
            <ellipse cx="300" cy="144" rx="166" ry="112" fill="#C98A4B" />
            {(
              [
                [222, 104, -28],
                [300, 84, 12],
                [374, 112, 40],
                [250, 172, 18],
                [334, 162, -20],
                [396, 178, 8],
                [300, 218, -8],
              ] as const
            ).map(([x, y, turn]) => (
              <g key={x + y} transform={\`translate(\${x} \${y}) rotate(\${turn})\`}>
                <path d="M-36 14C-34-12-6-24 18-18S42 10 30 20-20 32-36 14z" fill="#16273A" />
                <path d="M-28 10C-22-8-2-16 16-12" fill="none" stroke="#5B7C9C" strokeWidth="3" strokeLinecap="round" />
                <ellipse cx="6" cy="8" rx="19" ry="9" fill="#F0A24B" />
                <ellipse cx="3" cy="6" rx="9" ry="4" fill="#F8C98A" />
              </g>
            ))}
            <g fill="#5E8B4A">
              <circle cx="270" cy="132" r="4" />
              <circle cx="342" cy="120" r="4" />
              <circle cx="226" cy="146" r="3" />
              <circle cx="368" cy="206" r="4" />
              <circle cx="262" cy="212" r="3" />
            </g>
            <g transform="translate(530 226)">
              <circle r="42" fill="#F3C53C" />
              <circle r="34" fill="#FBE9A6" />
              <path d="M0-31V31M-27-15 27 15M-27 15 27-15" stroke="#F3C53C" strokeWidth="4" />
            </g>
          </>
        )}
        {art === 'fire' && (
          <>
            <rect width="600" height="300" fill="#24304A" />
            <rect y="120" width="600" height="80" fill="#354567" />
            <rect y="168" width="600" height="50" fill="#54597A" />
            <g fill="#F6E7C4">
              <circle cx="86" cy="48" r="2.5" />
              <circle cx="170" cy="82" r="2" />
              <circle cx="246" cy="36" r="2" />
              <circle cx="410" cy="58" r="2.5" />
              <circle cx="502" cy="34" r="2" />
              <circle cx="548" cy="92" r="2.5" />
            </g>
            <path d="M0 214c120-18 240 6 360-4s180-2 240 4v86H0z" fill="#B58A5F" />
            <ellipse cx="300" cy="256" rx="130" ry="18" fill="#8E6641" />
            <path d="M300 118c34 40 62 66 46 112-6 18-24 26-46 26s-42-8-48-28c-10-36 34-48 48-110z" fill="#E2602F" />
            <path d="M302 166c20 24 32 40 24 66-4 12-14 18-26 18s-24-6-27-20c-5-24 21-32 29-64z" fill="#F8B64A" />
            <g stroke="#4B3324" strokeWidth="14" strokeLinecap="round">
              <path d="M222 262l150-22M230 238l146 26" />
            </g>
          </>
        )}
      </g>
    </svg>
  );
}

// ============= GLYPHS =============

/** A galley tray: type set in rows, held by a frame. */
function GalleyMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g stroke="var(--color-on-accent)" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.5 7H7.5v14H20.5" />
        <path d="M12 11.5h8.5M12 16.5h5" strokeWidth="2.2" />
      </g>
    </svg>
  );
}

/** Each tile is a tiny drawing of the block it adds. */
function BlockGlyph({type, size = 40}: {type: BlockType; size?: number}) {
  const ink = {fill: 'currentColor'};
  return (
    <svg width={size} height={(size * 28) / 40} viewBox="0 0 40 28" aria-hidden="true" style={{flexShrink: 0}}>
      {type === 'masthead' && (
        <>
          <rect x="2" y="8" width="18" height="6" rx="1.5" {...ink} />
          <rect x="28" y="10" width="10" height="3" rx="1.5" {...ink} opacity="0.4" />
          <rect x="2" y="20" width="36" height="1.5" {...ink} opacity="0.4" />
        </>
      )}
      {type === 'heading' && (
        <>
          <rect x="3" y="7" width="34" height="5" rx="1.5" {...ink} />
          <rect x="3" y="16" width="22" height="5" rx="1.5" {...ink} />
        </>
      )}
      {type === 'text' && (
        <g {...ink} opacity="0.65">
          <rect x="3" y="5" width="34" height="2.5" rx="1.25" />
          <rect x="3" y="10.5" width="34" height="2.5" rx="1.25" />
          <rect x="3" y="16" width="34" height="2.5" rx="1.25" />
          <rect x="3" y="21.5" width="20" height="2.5" rx="1.25" />
        </g>
      )}
      {type === 'image' && (
        <>
          <rect x="3" y="3" width="34" height="22" rx="3" {...ink} opacity="0.18" />
          <circle cx="12" cy="10" r="3" fill="var(--color-accent)" />
          <path d="M3 22l10-7 7 5 8-9 9 9v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" {...ink} opacity="0.7" />
        </>
      )}
      {type === 'article' && (
        <>
          <rect x="3" y="5" width="14" height="18" rx="2" fill="var(--color-accent)" opacity="0.75" />
          <rect x="21" y="6" width="16" height="4" rx="1.5" {...ink} />
          <rect x="21" y="13" width="16" height="2.5" rx="1.25" {...ink} opacity="0.5" />
          <rect x="21" y="18.5" width="11" height="2.5" rx="1.25" {...ink} opacity="0.5" />
        </>
      )}
      {type === 'quote' && (
        <>
          <path d="M4 14c0-5 2-7.5 5.5-9v3C8 9 7.5 10 7.5 11.5H10V17H4zM13 14c0-5 2-7.5 5.5-9v3c-1.5 1-2 2-2 3.5H19V17h-6z" fill="var(--color-accent)" />
          <rect x="23" y="9" width="14" height="3" rx="1.5" {...ink} opacity="0.6" />
          <rect x="4" y="21" width="24" height="3" rx="1.5" {...ink} opacity="0.6" />
        </>
      )}
      {type === 'button' && (
        <>
          <rect x="5" y="7" width="30" height="14" rx="4" fill="var(--color-accent)" />
          <rect x="12" y="12.5" width="16" height="3" rx="1.5" fill="var(--color-on-accent)" />
        </>
      )}
      {type === 'divider' && (
        <path d="M3 14c3-4 5.5-4 8.5 0s5.5 4 8.5 0 5.5-4 8.5 0 5.5 4 8.5 0" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
      )}
      {type === 'footer' && (
        <>
          <rect x="3" y="5" width="34" height="1.500" {...ink} opacity="0.4" />
          <rect x="9" y="13" width="22" height="2.5" rx="1.25" {...ink} opacity="0.6" />
          <rect x="14" y="19" width="12" height="2.5" rx="1.25" {...ink} opacity="0.6" />
        </>
      )}
    </svg>
  );
}

// ============= THE LETTER =============

/** Text that becomes a field in place while its block is selected. */
function EditableText({
  value,
  label,
  isEditing,
  onChange,
}: {
  value: string;
  label: string;
  isEditing: boolean;
  onChange: (value: string) => void;
}) {
  if (!isEditing) return <div {...stylex.props(s.editShown)}>{value || ' '}</div>;
  return (
    <div {...stylex.props(s.edit)}>
      <div aria-hidden="true" {...stylex.props(s.editGhost)}>
        {\`\${value || label} \`}
      </div>
      <textarea
        aria-label={label}
        placeholder={label}
        rows={1}
        value={value}
        onChange={event => onChange(event.target.value)}
        {...stylex.props(s.editField)}
      />
    </div>
  );
}

type Patch = Record<string, string>;

function BlockView({
  block,
  isOn,
  isNarrow,
  headFont,
  onPatch,
}: {
  block: Block;
  isOn: boolean;
  isNarrow: boolean;
  headFont: CSSProperties;
  onPatch: (patch: Patch) => void;
}) {
  const field = (key: string, value: string, label: string) => (
    <EditableText value={value} label={label} isEditing={isOn} onChange={next => onPatch({[key]: next})} />
  );
  const pad = [s.pad, isNarrow && s.padNarrow] as const;
  switch (block.type) {
    case 'masthead':
      return (
        <div {...stylex.props(...pad, s.masthead)}>
          <div style={headFont} {...stylex.props(s.mastTitle)}>
            {block.title}
          </div>
          <div {...stylex.props(s.mastTag)}>{block.tagline}</div>
        </div>
      );
    case 'heading':
      return (
        <div {...stylex.props(...pad)}>
          <div
            style={headFont}
            {...stylex.props(
              block.size === 'l' ? s.headL : block.size === 'm' ? s.headM : s.headS,
              block.size === 'l' && isNarrow && s.headLNarrow,
              block.align === 'center' && s.center,
            )}>
            {field('text', block.text, 'Heading')}
          </div>
        </div>
      );
    case 'text':
      return (
        <div {...stylex.props(...pad)}>
          <div {...stylex.props(s.body, block.align === 'center' && s.center)}>{field('text', block.text, 'Text')}</div>
        </div>
      );
    case 'image':
      return (
        <div {...stylex.props(...pad)}>
          <Art art={block.art} label={block.alt || 'Image without a description'} xstyle={s.art} />
          {block.caption && <div {...stylex.props(s.caption)}>{block.caption}</div>}
        </div>
      );
    case 'article':
      return (
        <div {...stylex.props(...pad)}>
          <div {...stylex.props(s.article, isNarrow && s.articleNarrow)}>
            <Art art={block.art} xstyle={[s.articleArt, isNarrow && s.articleArtNarrow]} />
            <div>
              <div style={headFont} {...stylex.props(s.headS)}>
                {field('title', block.title, 'Title')}
              </div>
              <div {...stylex.props(s.articleBlurb)}>{field('blurb', block.blurb, 'Summary')}</div>
              <div {...stylex.props(s.articleLink)}>{block.linkText}</div>
            </div>
          </div>
        </div>
      );
    case 'quote':
      return (
        <div {...stylex.props(...pad, s.quote)}>
          <div style={headFont} {...stylex.props(s.quoteText)}>
            {field('text', block.text, 'Quote')}
          </div>
          <div {...stylex.props(s.quoteBy)}>{block.by}</div>
        </div>
      );
    case 'button':
      return (
        <div {...stylex.props(...pad, block.align === 'center' && s.center)}>
          <span {...stylex.props(s.cta, block.look === 'solid' ? s.ctaSolid : s.ctaOutline)}>{block.label || 'Button'}</span>
        </div>
      );
    case 'divider':
      return (
        <div {...stylex.props(...pad)}>
          {block.look === 'line' && <div {...stylex.props(s.rule)} />}
          {block.look === 'space' && <div {...stylex.props(s.space)} />}
          {block.look === 'wave' && (
            <svg width="96" height="12" viewBox="0 0 96 12" aria-hidden="true" {...stylex.props(s.wave)}>
              <path d="M2 6c6-6 9-6 15 0s9 6 15 0 9-6 15 0 9 6 15 0 9-6 15 0 9 6 17 0" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
          )}
        </div>
      );
    case 'footer':
      return (
        <div {...stylex.props(...pad, s.foot)}>
          {block.address}
          <br />
          <span {...stylex.props(s.footLink)}>Unsubscribe</span> or <span {...stylex.props(s.footLink)}>change how often we write</span>
        </div>
      );
  }
}

// ============= SETTINGS PANEL =============

function FieldGroup({label, children}: {label: string; children: ReactNode}) {
  return (
    <div role="group" aria-label={label}>
      <div {...stylex.props(s.fieldLabel)}>{label}</div>
      {children}
    </div>
  );
}

function Choice({label, value, options, onChange}: {label: string; value: string; options: Array<{value: string; label: string; icon?: typeof AlignLeftIcon}>; onChange: (value: string) => void}) {
  return (
    <FieldGroup label={label}>
      <SegmentedControl label={label} value={value} onChange={onChange} layout="fill" size="sm">
        {options.map(option => (
          <SegmentedControlItem
            key={option.value}
            value={option.value}
            label={option.label}
            isLabelHidden={Boolean(option.icon)}
            icon={option.icon && <Icon icon={option.icon} size="sm" />}
          />
        ))}
      </SegmentedControl>
    </FieldGroup>
  );
}

const ALIGN_OPTIONS = [
  {value: 'start', label: 'Left', icon: AlignLeftIcon},
  {value: 'center', label: 'Center', icon: AlignCenterIcon},
];

function ArtPicker({value, onChange}: {value: ArtId; onChange: (value: ArtId) => void}) {
  return (
    <FieldGroup label="Picture">
      <div {...stylex.props(s.artPicker)}>
        {(Object.keys(ART_NAMES) as ArtId[]).map(art => (
          <button
            key={art}
            type="button"
            aria-label={ART_NAMES[art]}
            aria-pressed={art === value}
            onClick={() => onChange(art)}
            {...stylex.props(s.artOption, art === value && s.artOn)}>
            <Art art={art} xstyle={s.artThumb} />
          </button>
        ))}
      </div>
    </FieldGroup>
  );
}

function LinkField({label, value, onChange}: {label: string; value: string; onChange: (value: string) => void}) {
  const isBad = !isUrl(value);
  return (
    <TextInput
      label={label}
      value={value}
      onChange={onChange}
      placeholder="https://"
      width="100%"
      statusVariant="detached"
      status={isBad ? {type: 'warning', message: value ? 'Start with https://' : 'Add an address'} : undefined}
    />
  );
}

function BlockSettings({block, onPatch}: {block: Block; onPatch: (patch: Patch) => void}) {
  const set = (key: string) => (value: string) => onPatch({[key]: value});
  return (
    <>
      {block.type === 'masthead' && (
        <>
          <TextInput label="Name" value={block.title} onChange={set('title')} width="100%" />
          <TextInput label="Line beside it" value={block.tagline} onChange={set('tagline')} width="100%" />
        </>
      )}
      {block.type === 'heading' && (
        <>
          <TextArea label="Text" value={block.text} onChange={set('text')} rows={2} width="100%" />
          <Choice
            label="Size"
            value={block.size}
            onChange={set('size')}
            options={[
              {value: 'l', label: 'Large'},
              {value: 'm', label: 'Medium'},
              {value: 's', label: 'Small'},
            ]}
          />
        </>
      )}
      {block.type === 'text' && <TextArea label="Text" value={block.text} onChange={set('text')} rows={9} width="100%" />}
      {block.type === 'image' && (
        <>
          <ArtPicker value={block.art} onChange={set('art')} />
          <TextArea
            label="Description"
            description="Read aloud to people who cannot see it."
            value={block.alt}
            onChange={set('alt')}
            rows={2}
            width="100%"
            statusVariant="detached"
            status={block.alt.trim() ? undefined : {type: 'warning', message: 'Say what the picture shows'}}
          />
          <TextInput label="Caption" value={block.caption} onChange={set('caption')} width="100%" />
        </>
      )}
      {block.type === 'article' && (
        <>
          <ArtPicker value={block.art} onChange={set('art')} />
          <TextInput label="Title" value={block.title} onChange={set('title')} width="100%" />
          <TextArea label="Summary" value={block.blurb} onChange={set('blurb')} rows={3} width="100%" />
          <TextInput label="Link text" value={block.linkText} onChange={set('linkText')} width="100%" />
          <LinkField label="Goes to" value={block.link} onChange={set('link')} />
        </>
      )}
      {block.type === 'quote' && (
        <>
          <TextArea label="Quote" value={block.text} onChange={set('text')} rows={3} width="100%" />
          <TextInput label="Said by" value={block.by} onChange={set('by')} width="100%" />
        </>
      )}
      {block.type === 'button' && (
        <>
          <TextInput label="Label" value={block.label} onChange={set('label')} width="100%" />
          <LinkField label="Goes to" value={block.url} onChange={set('url')} />
          <Choice
            label="Style"
            value={block.look}
            onChange={set('look')}
            options={[
              {value: 'solid', label: 'Solid'},
              {value: 'outline', label: 'Outline'},
            ]}
          />
        </>
      )}
      {block.type === 'divider' && (
        <Choice
          label="Style"
          value={block.look}
          onChange={set('look')}
          options={[
            {value: 'wave', label: 'Wave'},
            {value: 'line', label: 'Line'},
            {value: 'space', label: 'Space'},
          ]}
        />
      )}
      {block.type === 'footer' && (
        <TextArea label="Postal address" description="The law requires one in every letter." value={block.address} onChange={set('address')} rows={2} width="100%" />
      )}
      {'align' in block && <Choice label="Align" value={block.align} options={ALIGN_OPTIONS} onChange={set('align')} />}
      <Choice
        label="Background"
        value={block.tone}
        onChange={set('tone')}
        options={[
          {value: 'plain', label: 'Paper'},
          {value: 'tint', label: 'Tinted'},
        ]}
      />
    </>
  );
}

const SUBJECT_ROOM = 45;

function IssueSettings({issue, onPatch}: {issue: Issue; onPatch: (patch: Partial<Issue>) => void}) {
  const length = issue.subject.length;
  const isLong = length > SUBJECT_ROOM;
  return (
    <>
      <div>
        <TextArea label="Subject" value={issue.subject} onChange={subject => onPatch({subject})} rows={2} width="100%" />
        <div {...stylex.props(s.meter)}>
          <div {...stylex.props(s.meterTrack)}>
            <div {...stylex.props(s.meterFill(Math.min(100, (length / SUBJECT_ROOM) * 100), isLong ? 'var(--galley-warn)' : 'var(--color-accent)'))} />
          </div>
          <span {...stylex.props(s.quiet)}>{isLong ? \`\${length - SUBJECT_ROOM} cut off on phones\` : 'Fits on phones'}</span>
        </div>
      </div>
      <TextArea label="Preview text" value={issue.preheader} onChange={preheader => onPatch({preheader})} rows={3} width="100%" />
      <Selector label="Send to" options={AUDIENCES} value={issue.audience} onChange={audience => onPatch({audience})} width="100%" />
      <FieldGroup label="Color">
        <div {...stylex.props(s.swatches)}>
          {ACCENTS.map(accent => (
            <button
              key={accent.id}
              type="button"
              aria-label={accent.label}
              title={accent.label}
              aria-pressed={accent.id === issue.accent}
              onClick={() => onPatch({accent: accent.id})}
              {...stylex.props(s.swatch(accent.color))}>
              {accent.id === issue.accent && <Icon icon={CheckIcon} size="sm" color="inherit" />}
            </button>
          ))}
        </div>
      </FieldGroup>
      <Choice
        label="Headings"
        value={issue.face}
        onChange={face => onPatch({face: face as Issue['face']})}
        options={[
          {value: 'serif', label: 'Serif'},
          {value: 'sans', label: 'Sans'},
        ]}
      />
    </>
  );
}

// ============= PAGE =============

interface History {
  past: Doc[];
  present: Doc;
  future: Doc[];
  /** Consecutive edits with the same key are one undo step. */
  key: string | null;
}
type Drag = {kind: 'new'; type: BlockType} | {kind: 'move'; id: string};

export default function NewsletterComposer() {
  const showToast = useToast();
  const hasPalette = useMediaQuery('(min-width: 1180px)');
  const hasInspector = useMediaQuery('(min-width: 860px)');
  const rootRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(10);

  const [history, setHistory] = useState<History>({past: [], present: START, future: [], key: null});
  const [selectedId, setSelectedId] = useState<string | null>('b3');
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop');
  const [scheme, setScheme] = useState<'light' | 'dark' | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'blocks' | 'settings' | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [outgoing, setOutgoing] = useState<{when: string; doc: Doc} | null>(null);

  const doc = history.present;
  const {issue, blocks} = doc;
  const selected = blocks.find(block => block.id === selectedId);
  const selectedIndex = selected ? blocks.indexOf(selected) : -1;
  const problems = findProblems(doc);
  const isNarrow = device === 'phone' || !hasInspector;

  const commit = (next: Doc, key: string | null = null) =>
    setHistory(current => ({
      past: key !== null && key === current.key ? current.past : [...current.past.slice(-60), current.present],
      present: next,
      future: [],
      key,
    }));
  const undo = () =>
    setHistory(current =>
      current.past.length === 0
        ? current
        : {past: current.past.slice(0, -1), present: current.past[current.past.length - 1], future: [current.present, ...current.future], key: null},
    );
  const redo = () =>
    setHistory(current =>
      current.future.length === 0
        ? current
        : {past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1), key: null},
    );

  const setBlocks = (next: Block[], key?: string) => commit({issue, blocks: next}, key);
  const patchBlock = (id: string, patch: Patch) =>
    setBlocks(
      blocks.map(block => (block.id === id ? ({...block, ...patch} as Block) : block)),
      \`\${id}:\${Object.keys(patch).join()}\`,
    );
  const patchIssue = (patch: Partial<Issue>) => commit({blocks, issue: {...issue, ...patch}}, \`issue:\${Object.keys(patch).join()}\`);

  const reveal = (id: string) =>
    requestAnimationFrame(() => document.getElementById(\`galley-\${id}\`)?.scrollIntoView({block: 'nearest', behavior: 'smooth'}));
  const select = (id: string | null) => {
    setSelectedId(id);
    if (id) reveal(id);
  };
  const insert = (type: BlockType, at?: number) => {
    const id = \`b\${nextId.current++}\`;
    const last = blocks[blocks.length - 1]?.type === 'footer' && type !== 'footer' ? blocks.length - 1 : blocks.length;
    const index = at ?? (selected ? selectedIndex + 1 : last);
    setBlocks([...blocks.slice(0, index), makeBlock(type, id), ...blocks.slice(index)]);
    setSheet(null);
    select(id);
  };
  const move = (id: string, by: number) => {
    const from = blocks.findIndex(block => block.id === id);
    const to = from + by;
    if (to < 0 || to >= blocks.length) return;
    const next = [...blocks];
    next.splice(to, 0, ...next.splice(from, 1));
    setBlocks(next);
    reveal(id);
  };
  const duplicate = (id: string) => {
    const index = blocks.findIndex(block => block.id === id);
    const copy = {...blocks[index], id: \`b\${nextId.current++}\`};
    setBlocks([...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)]);
    select(copy.id);
  };
  const remove = (id: string) => {
    const index = blocks.findIndex(block => block.id === id);
    const next = blocks.filter(block => block.id !== id);
    const name = TYPE_NAMES[blocks[index].type];
    setBlocks(next);
    setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    const dismiss = showToast({
      body: \`\${name} removed\`,
      uniqueID: 'galley-remove',
      collisionBehavior: 'overwrite',
      endContent: (
        <Button
          label="Undo"
          size="sm"
          onClick={() => {
            undo();
            setSelectedId(id);
            dismiss();
          }}
        />
      ),
    });
  };

  const drop = () => {
    if (drag && dropAt !== null) {
      if (drag.kind === 'new') insert(drag.type, dropAt);
      else {
        const from = blocks.findIndex(block => block.id === drag.id);
        if (dropAt !== from && dropAt !== from + 1) {
          const next = [...blocks];
          const [moved] = next.splice(from, 1);
          next.splice(dropAt > from ? dropAt - 1 : dropAt, 0, moved);
          setBlocks(next);
        }
      }
    }
    setDrag(null);
    setDropAt(null);
  };
  const dragOver = (event: DragEvent<HTMLDivElement>, index: number) => {
    if (!drag) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    setDropAt(event.clientY < box.top + box.height / 2 ? index : index + 1);
  };
  const startDrag = (event: DragEvent<HTMLElement>, next: Drag) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', next.kind);
    setDrag(next);
  };
  const endDrag = () => {
    setDrag(null);
    setDropAt(null);
  };

  const frameKeys = (event: KeyboardEvent<HTMLDivElement>, id: string) => {
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      move(id, event.key === 'ArrowUp' ? -1 : 1);
    }
    if (event.key === 'Escape') {
      event.currentTarget.focus();
      setSelectedId(null);
    }
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(id);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove(id);
    }
  };
  useHotkeys([
    {keys: 'mod+z', allowInInputs: true, onPress: event => (event.preventDefault(), undo())},
    {keys: 'mod+shift+z', allowInInputs: true, onPress: event => (event.preventDefault(), redo())},
  ]);

  const flipScheme = () => {
    if (scheme) {
      setScheme(scheme === 'dark' ? 'light' : 'dark');
      return;
    }
    const declared = rootRef.current ? getComputedStyle(rootRef.current).colorScheme : 'light';
    const isDark = declared.includes('light') ? declared.includes('dark') && matchMedia('(prefers-color-scheme: dark)').matches : declared.includes('dark');
    setScheme(isDark ? 'light' : 'dark');
  };
  const schedule = (when: string) => {
    if (problems.length > 0) {
      setTimeout(() => setIsListOpen(true), 0);
      return;
    }
    setOutgoing({when, doc});
    const size = AUDIENCE_SIZE[issue.audience];
    showToast({body: when === 'now' ? \`Sent to \${size} readers\` : \`Scheduled for \${when}, to \${size} readers\`, uniqueID: 'galley-schedule'});
  };
  const openProblem = (problem: Problem) => {
    setIsListOpen(false);
    select(problem.blockId);
    if (!hasInspector) setSheet('settings');
  };
  // An edit after scheduling or sending means that letter is out of date.
  const isStale = outgoing !== null && outgoing.doc !== doc;
  const isSent = outgoing?.when === 'now';
  const status = !outgoing
    ? 'Draft saved'
    : isStale
      ? \`Changed since \${isSent ? 'sending' : 'scheduling'}\`
      : isSent
        ? 'Sent just now'
        : \`Goes out \${outgoing.when}\`;

  const accent = ACCENTS.find(entry => entry.id === issue.accent) ?? ACCENTS[0];
  const headFont = {fontFamily: FACES[issue.face]};
  const hasProblem = (id: string) => problems.some(problem => problem.blockId === id);

  const tiles = (isWide: boolean) => (
    <div {...stylex.props(s.tiles, isWide && s.tilesWide)}>
      {PALETTE.map(type => (
        <button
          key={type}
          type="button"
          draggable
          onDragStart={event => startDrag(event, {kind: 'new', type})}
          onDragEnd={endDrag}
          onClick={() => insert(type)}
          {...stylex.props(s.tile)}>
          <BlockGlyph type={type} />
          {TYPE_NAMES[type]}
        </button>
      ))}
    </div>
  );

  const settings = (
    <div {...stylex.props(s.inspector)}>
      <div {...stylex.props(s.inspectorHead)}>
        {selected && <BlockGlyph type={selected.type} size={26} />}
        <Heading level={2} xstyle={s.inspectorTitle}>
          {selected ? TYPE_NAMES[selected.type] : 'Issue settings'}
        </Heading>
        <span {...stylex.props(s.grow)} />
        {selected && hasInspector && <Button label="Done" size="sm" variant="ghost" style={{marginInlineEnd: -10}} onClick={() => setSelectedId(null)} />}
      </div>
      <div key={selectedId ?? 'issue'} {...stylex.props(s.fields)}>
        {selected ? (
          <BlockSettings block={selected} onPatch={patch => patchBlock(selected.id, patch)} />
        ) : (
          <IssueSettings issue={issue} onPatch={patchIssue} />
        )}
      </div>
    </div>
  );

  return (
    <div ref={rootRef} {...stylex.props(s.root)} style={TOKENS}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.headGroup)}>
                <GalleyMark />
                <input
                  aria-label="Issue name"
                  value={issue.name}
                  onChange={event => patchIssue({name: event.target.value})}
                  style={{width: \`\${Math.max(5, issue.name.length + 2)}ch\`}}
                  {...stylex.props(s.issueName)}
                />
                <span aria-live="polite" {...stylex.props(s.saved)}>
                  {status}
                </span>
              </div>
              <div {...stylex.props(s.headMiddle)}>
                <SegmentedControl label="Preview size" size="sm" value={device} onChange={value => setDevice(value as 'desktop' | 'phone')}>
                  <SegmentedControlItem value="desktop" label="Desktop" isLabelHidden icon={<Icon icon={MonitorIcon} size="sm" />} />
                  <SegmentedControlItem value="phone" label="Phone" isLabelHidden icon={<Icon icon={SmartphoneIcon} size="sm" />} />
                </SegmentedControl>
                <IconButton
                  label={scheme === 'dark' ? 'Preview the letter in light' : scheme === 'light' ? 'Preview the letter in dark' : 'Preview the letter in the other scheme'}
                  tooltip="Flip light and dark in the letter"
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={scheme === 'dark' ? SunIcon : MoonIcon} size="sm" />}
                  onClick={flipScheme}
                />
                <IconButton label="Undo" tooltip="Undo" size="sm" variant="ghost" isDisabled={history.past.length === 0} icon={<Icon icon={UndoIcon} size="sm" />} onClick={undo} />
                <IconButton label="Redo" tooltip="Redo" size="sm" variant="ghost" isDisabled={history.future.length === 0} icon={<Icon icon={RedoIcon} size="sm" />} onClick={redo} />
              </div>
              <div {...stylex.props(s.headEnd)}>
                {problems.length > 0 && (
                  <Popover
                    label="Things to fix"
                    isOpen={isListOpen}
                    onOpenChange={setIsListOpen}
                    alignment="end"
                    width={300}
                    padding={0}
                    content={
                      <ul {...stylex.props(s.problemList)}>
                        {problems.map((problem, index) => (
                          <li key={index}>
                            <button type="button" onClick={() => openProblem(problem)} {...stylex.props(s.problem)}>
                              <span {...stylex.props(s.problemTitle)}>{problem.title}</span>
                              <span {...stylex.props(s.quiet)}>{problem.detail}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    }>
                    {trigger => (
                      <button type="button" {...trigger} {...stylex.props(s.problemButton)}>
                        <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
                        {problems.length} to fix
                      </button>
                    )}
                  </Popover>
                )}
                <span {...stylex.props(s.wideOnly)}>
                  <Button label="Send test" onClick={() => showToast({body: 'Test sent to agnes@lowtide.example', uniqueID: 'galley-test'})} />
                </span>
                {outgoing && !isStale && isSent ? (
                  <Button label="Sent" isDisabled icon={<Icon icon={CheckIcon} size="sm" />} />
                ) : outgoing && !isStale ? (
                  <Button
                    label="Unschedule"
                    onClick={() => {
                      setOutgoing(null);
                      showToast({body: 'Back to a draft', uniqueID: 'galley-schedule'});
                    }}
                  />
                ) : (
                  <DropdownMenu
                    button={{label: outgoing && !isSent ? 'Reschedule' : 'Schedule', variant: 'primary'}}
                    alignment="end"
                    menuWidth={264}
                    items={[
                      {label: 'Friday, July 3, 8:00 AM', description: 'Your usual time', onClick: () => schedule('Fri, Jul 3, 8:00 AM')},
                      {label: 'Saturday, July 4, 9:00 AM', description: 'The day before the tide', onClick: () => schedule('Sat, Jul 4, 9:00 AM')},
                      {type: 'divider'},
                      {label: \`Send now to \${AUDIENCE_SIZE[issue.audience]} readers\`, onClick: () => schedule('now')},
                    ]}
                  />
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasPalette ? (
            <LayoutPanel width={236} padding={0} hasDivider isScrollable={false} label="Blocks">
              <div {...stylex.props(s.side)}>
                <Heading level={2} xstyle={s.sideTitle}>
                  Add a block
                </Heading>
                {tiles(false)}
                <Heading level={2} xstyle={[s.sideTitle, s.outlineTitle]}>
                  In this issue
                </Heading>
                <ul {...stylex.props(s.outline)}>
                  {blocks.map(block => (
                    <li key={block.id}>
                      <button
                        type="button"
                        aria-current={block.id === selectedId || undefined}
                        onClick={() => select(block.id)}
                        {...stylex.props(s.outlineRow, block.id === selectedId && s.outlineOn)}>
                        <BlockGlyph type={block.type} size={20} />
                        <span {...stylex.props(s.clip)}>{summary(block)}</span>
                        {hasProblem(block.id) && <span role="img" aria-label="Needs fixing" {...stylex.props(s.warnDot)} />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} label="Letter">
            <div
              {...stylex.props(s.canvas)}
              onClick={event => event.target === event.currentTarget && setSelectedId(null)}>
              <div {...stylex.props(s.stage(device === 'phone' ? 375 : 600))}>
                <button
                  type="button"
                  aria-label="Subject and preview text"
                  onClick={() => {
                    setSelectedId(null);
                    if (!hasInspector) setSheet('settings');
                  }}
                  {...stylex.props(s.inboxLine, !selected && hasInspector && s.inboxOn)}>
                  <span style={{backgroundColor: accent.color}} {...stylex.props(s.sender)}>
                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                      <path d="M2 7c2.3-2.4 4.7-2.4 7 0s4.7 2.4 7 0M2 12c2.3-2.4 4.7-2.4 7 0s4.7 2.4 7 0" stroke="var(--color-background-surface)" strokeWidth="1.9" fill="none" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span {...stylex.props(s.inboxText)}>
                    <span {...stylex.props(s.inboxTop)}>
                      <span {...stylex.props(s.clip)} style={{fontWeight: 600, color: 'var(--color-text-primary)'}}>
                        {issue.subject || 'No subject'}
                      </span>
                    </span>
                    <span {...stylex.props(s.quiet, s.clip)} style={{display: 'block'}}>
                      {issue.preheader}
                    </span>
                  </span>
                </button>

                <div
                  style={{'--mail-accent': accent.color, ...(scheme && {colorScheme: scheme})} as CSSProperties}
                  onDrop={event => {
                    event.preventDefault();
                    drop();
                  }}
                  {...stylex.props(s.paper)}>
                  {blocks.map((block, index) => {
                    const isOn = block.id === selectedId;
                    return (
                      <div
                        key={block.id}
                        id={\`galley-\${block.id}\`}
                        role="group"
                        tabIndex={0}
                        aria-label={\`\${TYPE_NAMES[block.type]} block, \${index + 1} of \${blocks.length}\`}
                        onClick={() => !isOn && setSelectedId(block.id)}
                        onKeyDown={event => frameKeys(event, block.id)}
                        onDragOver={event => dragOver(event, index)}
                        {...stylex.props(
                          s.frame,
                          block.tone === 'tint' && s.tint,
                          isOn && s.frameOn,
                          drag?.kind === 'move' && drag.id === block.id && s.frameDragged,
                        )}>
                        <BlockView block={block} isOn={isOn} isNarrow={isNarrow} headFont={headFont} onPatch={patch => patchBlock(block.id, patch)} />
                        {isOn && hasInspector && (
                          <div role="toolbar" aria-label={\`\${TYPE_NAMES[block.type]} actions\`} {...stylex.props(s.tools)}>
                            <span draggable title="Drag to move" onDragStart={event => startDrag(event, {kind: 'move', id: block.id})} onDragEnd={endDrag} {...stylex.props(s.tool, s.grip)}>
                              <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
                            </span>
                            <ToolButton label="Move up" icon={ArrowUpIcon} isDisabled={index === 0} onClick={() => move(block.id, -1)} />
                            <ToolButton label="Move down" icon={ArrowDownIcon} isDisabled={index === blocks.length - 1} onClick={() => move(block.id, 1)} />
                            <ToolButton label="Duplicate" icon={CopyIcon} onClick={() => duplicate(block.id)} />
                            <ToolButton label="Delete" icon={Trash2Icon} onClick={() => remove(block.id)} />
                          </div>
                        )}
                        {!drag && index < blocks.length - 1 && (
                          <div {...stylex.props(s.gap)} onClick={event => event.stopPropagation()}>
                            <span {...stylex.props(s.gapLine)} />
                            <DropdownMenu
                              renderTrigger={trigger => (
                                <button type="button" aria-label={\`Add a block after \${summary(block)}\`} {...trigger} {...stylex.props(s.gapButton)}>
                                  <Icon icon={PlusIcon} size="sm" color="inherit" />
                                </button>
                              )}
                              menuWidth={180}
                              items={PALETTE.map(type => ({label: TYPE_NAMES[type], onClick: () => insert(type, index + 1)}))}
                            />
                          </div>
                        )}
                        {drag && dropAt === index && <span {...stylex.props(s.drop, s.dropBefore)} />}
                        {drag && dropAt === index + 1 && index === blocks.length - 1 && <span {...stylex.props(s.drop, s.dropAfter)} />}
                      </div>
                    );
                  })}
                  {blocks.length === 0 && (
                    <div
                      onDragOver={event => {
                        event.preventDefault();
                        setDropAt(0);
                      }}
                      {...stylex.props(s.empty)}>
                      The page is blank. Add a block to begin.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
        end={
          hasInspector ? (
            <LayoutPanel width={304} padding={0} hasDivider isScrollable={false} label="Settings">
              {settings}
            </LayoutPanel>
          ) : undefined
        }
        footer={
          hasPalette ? undefined : (
            <LayoutFooter hasDivider padding={0}>
              <div {...stylex.props(s.bottomBar)}>
                {selected && !hasInspector ? (
                  <IconButton label="Add a block" size="lg" variant="secondary" icon={<Icon icon={PlusIcon} />} onClick={() => setSheet('blocks')} />
                ) : (
                  <Button label="Add a block" size="lg" width={hasInspector ? undefined : '100%'} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setSheet('blocks')} />
                )}
                {!hasInspector && (
                  <Button
                    label={selected ? \`Edit \${TYPE_NAMES[selected.type].toLowerCase()}\` : 'Issue settings'}
                    size="lg"
                    width="100%"
                    icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                    onClick={() => setSheet('settings')}
                  />
                )}
                {selected && !hasInspector && (
                  <span {...stylex.props(s.barActions)}>
                    <IconButton label="Move up" size="lg" variant="ghost" isDisabled={selectedIndex === 0} icon={<Icon icon={ArrowUpIcon} />} onClick={() => move(selected.id, -1)} />
                    <IconButton label="Move down" size="lg" variant="ghost" isDisabled={selectedIndex === blocks.length - 1} icon={<Icon icon={ArrowDownIcon} />} onClick={() => move(selected.id, 1)} />
                    <IconButton label="Duplicate" size="lg" variant="ghost" icon={<Icon icon={CopyIcon} />} onClick={() => duplicate(selected.id)} />
                    <IconButton label="Delete" size="lg" variant="ghost" icon={<Icon icon={Trash2Icon} />} onClick={() => remove(selected.id)} />
                  </span>
                )}
              </div>
            </LayoutFooter>
          )
        }
      />

      {!hasPalette && (
        <BottomSheet isOpen={sheet === 'blocks'} onOpenChange={isOpen => setSheet(isOpen ? 'blocks' : null)} label="Add a block" padding={0}>
          <div {...stylex.props(s.sheetBody)}>
            <div {...stylex.props(s.inspectorHead)} style={{paddingInline: 0}}>
              <Heading level={2} xstyle={s.inspectorTitle}>
                Add a block
              </Heading>
            </div>
            {tiles(hasInspector)}
          </div>
        </BottomSheet>
      )}
      {!hasInspector && (
        <BottomSheet isOpen={sheet === 'settings'} onOpenChange={isOpen => setSheet(isOpen ? 'settings' : null)} label="Settings" padding={0}>
          {settings}
        </BottomSheet>
      )}
    </div>
  );
}

function ToolButton({label, icon, isDisabled, onClick}: {label: string; icon: typeof CopyIcon; isDisabled?: boolean; onClick: () => void}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={isDisabled}
      onClick={event => {
        event.stopPropagation();
        onClick();
      }}
      {...stylex.props(s.tool)}>
      <Icon icon={icon} size="sm" color="inherit" />
    </button>
  );
}
`;export{e as default};