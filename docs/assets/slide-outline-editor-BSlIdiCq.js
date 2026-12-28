var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slide Outline Editor: write a deck as a list and watch it lay itself out.
 *
 * Frame: LayoutHeader (mark, deck, length, undo, new slide) | LayoutContent: the
 * outline, with a small bar of moves above it | LayoutPanel end, half the width:
 * every slide, drawn live.
 *
 * The top line of each group is a slide title and the lines under it are what is
 * on the slide. Enter starts a line, Tab pushes it in, Shift Tab pulls it out,
 * and pulling a point all the way out makes it a slide. Lines and whole slides
 * drag by their handle. The layout is chosen from what you wrote: a line on its
 * own is a statement, "40%: fewer calls" is a big number, points with details
 * become columns. The part of the slide you are writing is outlined.
 *
 * Responsive contract:
 * - >=1000px: outline and slides side by side, each scrolling on its own.
 * - <1000px: the slide you are writing stays pinned above the outline, and the
 *   bar of moves sits at the bottom, since phones have no Tab key.
 *
 * Color: chrome is tokens with one navy accent. Slides keep the deck's colors in
 * both schemes.
 *
 * Fixture policy: one onboarding playbook. No clocks, randomness, or network
 * assets.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  GripVerticalIcon,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  PlusIcon,
  Redo2Icon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-react';

// ============= OUTLINE =============

type Level = 0 | 1 | 2;

interface Row {
  id: string;
  level: Level;
  text: string;
}

const OUTLINE: Row[] = [
  {id: 'r1', level: 0, text: 'The first 30 days'},
  {id: 'r2', level: 1, text: 'How a new customer gets to their first win'},
  {id: 'r3', level: 0, text: 'What good looks like'},
  {id: 'r4', level: 1, text: '2 days: to send the first invoice'},
  {id: 'r5', level: 1, text: '9 in 10: finish setting up'},
  {id: 'r6', level: 1, text: '40%: fewer calls to support'},
  {id: 'r7', level: 0, text: 'Three people look after them'},
  {id: 'r8', level: 1, text: 'Ana sets it up'},
  {id: 'r9', level: 2, text: 'Calls within a day of signing'},
  {id: 'r10', level: 2, text: 'Moves their old records over'},
  {id: 'r11', level: 1, text: 'Theo teaches the team'},
  {id: 'r12', level: 2, text: 'Two short sessions, recorded'},
  {id: 'r13', level: 1, text: 'Ruth checks in'},
  {id: 'r14', level: 2, text: 'On day 10 and day 30'},
  {id: 'r15', level: 0, text: 'The first week'},
  {id: 'r16', level: 1, text: 'Connect the bank account'},
  {id: 'r17', level: 1, text: 'Invite two teammates'},
  {id: 'r18', level: 1, text: 'Send one real invoice'},
  {id: 'r19', level: 0, text: 'Nobody should have to wait for us'},
  {id: 'r20', level: 0, text: 'When it goes quiet'},
  {id: 'r21', level: 1, text: 'After three days'},
  {id: 'r22', level: 2, text: 'Ana sends a two-minute video'},
  {id: 'r23', level: 1, text: 'After ten days'},
  {id: 'r24', level: 2, text: 'Ruth calls, and offers to do it with them'},
  {id: 'r25', level: 0, text: 'Try it with the next five customers'},
  {id: 'r26', level: 1, text: 'Pick them on Monday'},
  {id: 'r27', level: 1, text: 'Compare with the last five in March'},
];

type LayoutId = 'cover' | 'statement' | 'numbers' | 'columns' | 'list';
const LAYOUT_NAMES: Record<LayoutId, string> = {
  cover: 'Cover',
  statement: 'Statement',
  numbers: 'Big numbers',
  columns: 'Columns',
  list: 'List',
};

interface Point {
  row: Row;
  details: Row[];
}

interface Slide {
  title: Row;
  points: Point[];
  /** Where this slide starts and stops in the outline. */
  from: number;
  to: number;
}

function toSlides(rows: Row[]): Slide[] {
  const slides: Slide[] = [];
  rows.forEach((row, index) => {
    const slide = slides[slides.length - 1];
    if (row.level === 0 || !slide) {
      slides.push({title: row, points: [], from: index, to: index + 1});
      return;
    }
    slide.to = index + 1;
    const point = slide.points[slide.points.length - 1];
    if (row.level === 2 && point) point.details.push(row);
    else slide.points.push({row, details: []});
  });
  return slides;
}

/** "40%: fewer calls" is a number and what it means. */
function asNumber(text: string): [string, string] | null {
  const match = /^(.{1,12}?):\\s+(.+)$/.exec(text);
  return match && /\\d/.test(match[1]) ? [match[1], match[2]] : null;
}

function pickLayout(slide: Slide, index: number): LayoutId {
  const {points} = slide;
  if (index === 0) return 'cover';
  if (points.length === 0) return 'statement';
  if (points.length <= 4 && points.every(point => asNumber(point.row.text))) return 'numbers';
  if (points.length <= 4 && points.some(point => point.details.length > 0)) return 'columns';
  return 'list';
}

/** A line can be at most one step deeper than the line above it. */
function tidy(rows: Row[]): Row[] {
  let above = -1;
  return rows.map(row => {
    const level = Math.min(row.level, above + 1) as Level;
    above = level;
    return level === row.level ? row : {...row, level};
  });
}

/** A line and everything under it. */
function blockEnd(rows: Row[], from: number): number {
  let to = from + 1;
  while (to < rows.length && rows[to].level > rows[from].level) to += 1;
  return to;
}

function moveBlock(rows: Row[], from: number, gap: number): Row[] {
  const to = blockEnd(rows, from);
  if (gap >= from && gap <= to) return rows;
  const block = rows.slice(from, to);
  const rest = [...rows.slice(0, from), ...rows.slice(to)];
  const spot = gap > from ? gap - block.length : gap;
  return tidy([...rest.slice(0, spot), ...block, ...rest.slice(spot)]);
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 999px)';
const PHONE = '@media (max-width: 639px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const NAVY = '#12314A';
const SUN = '#FFC83D';
const MIST = '#E8F0F5';
const SLATE = '#4B6577';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#17466B, #FFD05C)',
  '--color-text-accent': 'light-dark(#17466B, #FFD978)',
  '--color-icon-accent': 'light-dark(#17466B, #FFD978)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14222E)',
  '--color-accent-muted': 'light-dark(#E4EEF5, #2B3640)',
  '--color-background-body': 'light-dark(#E7ECEF, #101418)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191F24)',
  '--color-border': 'light-dark(#DBE2E6, #2E373E)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 6, height: 60, paddingInline: {default: 16, [PHONE]: 12}},
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 6},
  titles: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  sub: {
    margin: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- outline ----
  tools: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: {default: 'flex-start', [NARROW]: 'space-around'},
    gap: 2,
    paddingInline: {default: 34, [NARROW]: 8},
    height: 48,
  },
  toolsEnd: {marginInlineStart: 'auto', fontSize: 13, color: 'var(--color-text-secondary)', paddingInlineEnd: 8},
  toolsTop: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 3,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  outline: {
    position: 'relative',
    maxWidth: 720,
    marginInline: 'auto',
    paddingInline: {default: 20, [NARROW]: 4},
    paddingBlockStart: {default: 14, [NARROW]: 8},
    paddingBlockEnd: {default: 200, [NARROW]: 120},
  },
  group: {
    position: 'relative',
    paddingBlock: 10,
    paddingInlineStart: {default: 44, [NARROW]: 36},
    paddingInlineEnd: 12,
    borderRadius: 'var(--radius-container)',
  },
  groupOn: {backgroundColor: 'var(--color-accent-muted)'},
  number: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlockStart: 16,
    width: {default: 36, [NARROW]: 30},
    textAlign: 'center',
    fontSize: 14,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  numberOn: {color: 'var(--color-text-accent)', fontWeight: 700},
  row: {
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    transitionProperty: 'opacity',
    transitionDuration: {default: '120ms', [REDUCED]: '0ms'},
  },
  rowIn: {paddingInlineStart: 0},
  rowDeep: {paddingInlineStart: 26},
  rowLifted: {opacity: 0.35},
  dot: {
    flexShrink: 0,
    width: 6,
    height: 6,
    marginBlockStart: 11,
    marginInlineEnd: 12,
    marginInlineStart: 2,
    borderRadius: 3,
    backgroundColor: 'var(--color-text-secondary)',
  },
  dotDeep: {
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)',
  },
  // The hidden copy of the text gives the box its height, so lines can wrap.
  field: {position: 'relative', flexGrow: 1, minWidth: 0, display: 'grid'},
  ghost: {
    gridArea: '1 / 1',
    visibility: 'hidden',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    minHeight: 28,
  },
  input: {
    gridArea: '1 / 1',
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    resize: 'none',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    caretColor: 'var(--color-accent)',
    '::placeholder': {color: 'var(--color-text-disabled)'},
  },
  titleText: {fontSize: 19, lineHeight: '30px', fontWeight: 650, letterSpacing: '-0.01em'},
  pointText: {fontSize: 16, lineHeight: '28px'},
  deepText: {fontSize: 15, lineHeight: '28px', color: 'var(--color-text-secondary)'},
  grip: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 28,
    marginInlineStart: 4,
    padding: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-secondary)',
    cursor: 'grab',
    touchAction: 'none',
    opacity: {default: 0.35, ':hover': 1, ':focus-visible': 1},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  drop: {
    position: 'absolute',
    insetInline: 16,
    height: 3,
    marginBlockStart: -1.5,
    borderRadius: 2,
    backgroundColor: 'var(--color-accent)',
    pointerEvents: 'none',
    zIndex: 2,
  },
  dropAt: (top: number) => ({insetBlockStart: top}),
  addRow: {paddingInlineStart: {default: 36, [NARROW]: 28}, paddingBlockStart: 8},

  // ---- slides ----
  slides: {
    listStyle: 'none',
    margin: 0,
    boxSizing: 'border-box',
    minHeight: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 26,
    paddingInline: 40,
    paddingBlock: 24,
    paddingBlockEnd: 80,
    backgroundColor: 'var(--color-background-body)',
  },
  shot: {width: '100%', maxWidth: 640, marginInline: 'auto', scrollMarginBlock: 24},
  open: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    overflow: 'hidden',
    textAlign: 'start',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    boxShadow: {
      default: '0 1px 2px rgba(10, 30, 45, 0.10), 0 6px 20px rgba(10, 30, 45, 0.08)',
      ':hover': {
        default: '0 1px 2px rgba(10, 30, 45, 0.10), 0 6px 20px rgba(10, 30, 45, 0.08)',
        [HOVER]: '0 2px 4px rgba(10, 30, 45, 0.12), 0 12px 30px rgba(10, 30, 45, 0.16)',
      },
    },
    outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  openOn: {boxShadow: '0 0 0 3px var(--color-background-body), 0 0 0 5px var(--color-accent), 0 14px 40px rgba(10, 30, 45, 0.18)'},
  shotFoot: {display: 'flex', alignItems: 'center', gap: 10, height: 32, marginBlockStart: 8, fontSize: 14},
  shotNo: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  shotEnd: {marginInlineStart: 'auto'},
  pinned: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 3,
    paddingInline: {default: 24, [PHONE]: 12},
    paddingBlock: 12,
    paddingBlockEnd: 6,
    backgroundColor: 'var(--color-background-body)',
    boxShadow: '0 1px 0 var(--color-border)',
  },
  pinnedShot: {maxWidth: 520, marginInline: 'auto'},

  // ---- a slide: every size is in slide units, 960 wide ----
  paper: {
    '--u': 'calc(100cqw / 960)',
    containerType: 'inline-size',
    position: 'relative',
    display: 'block',
    width: '100%',
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    color: NAVY,
    fontFamily: 'Figtree, "Helvetica Neue", Arial, sans-serif',
    lineHeight: 1.25,
  },
  inner: {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(30 * var(--u))',
    padding: 'calc(60 * var(--u))',
  },
  coverPaper: {backgroundColor: NAVY, color: '#FFFFFF', justifyContent: 'flex-end', gap: 'calc(18 * var(--u))'},
  sunPaper: {backgroundColor: SUN, justifyContent: 'center'},
  sky: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  type: (size: number) => ({fontSize: \`calc(\${size} * var(--u))\`}),
  head: {
    position: 'relative',
    display: 'block',
    alignSelf: 'flex-start',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    lineHeight: 1.06,
    textWrap: 'balance',
    borderRadius: 'calc(6 * var(--u))',
  },
  coverHead: {maxWidth: '64%'},
  coverSub: {position: 'relative', alignSelf: 'flex-start', maxWidth: '52%', textWrap: 'balance', color: '#BFD6E6', borderRadius: 'calc(6 * var(--u))'},
  live: {boxShadow: '0 0 0 calc(4 * var(--u)) rgba(255, 255, 255, 0.9), 0 0 0 calc(8 * var(--u)) #2F86C9'},
  empty: {opacity: 0.4},
  body: {display: 'flex', flexGrow: 1, minHeight: 0, gap: 'calc(20 * var(--u))'},
  bodyDown: {flexDirection: 'column', gap: 'calc(14 * var(--u))'},
  bodyMid: {flexGrow: 0, marginBlock: 'auto'},
  stat: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(12 * var(--u))',
    paddingBlock: 'calc(14 * var(--u))',
    paddingInlineStart: 'calc(22 * var(--u))',
    paddingInlineEnd: 'calc(8 * var(--u))',
    borderInlineStartWidth: 'calc(6 * var(--u))',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: SUN,
  },
  big: {display: 'block', fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1, whiteSpace: 'nowrap'},
  soft: {color: SLATE},
  column: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(12 * var(--u))',
    padding: 'calc(24 * var(--u))',
    borderRadius: 'calc(20 * var(--u))',
    backgroundColor: MIST,
    overflow: 'hidden',
  },
  strong: {display: 'block', fontWeight: 700, lineHeight: 1.15, borderRadius: 'calc(6 * var(--u))'},
  detail: {display: 'block', color: SLATE, borderRadius: 'calc(6 * var(--u))'},
  bar: {display: 'block', width: 'calc(44 * var(--u))', height: 'calc(8 * var(--u))', borderRadius: 'calc(4 * var(--u))', backgroundColor: SUN},
  item: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(24 * var(--u))',
    paddingInline: 'calc(24 * var(--u))',
    borderRadius: 'calc(18 * var(--u))',
    backgroundColor: MIST,
    fontWeight: 600,
  },
  itemNo: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '1.9em',
    height: '1.9em',
    borderRadius: '50%',
    backgroundColor: NAVY,
    color: '#FFFFFF',
    fontSize: '0.8em',
    fontWeight: 700,
  },
});

// ============= SLIDE =============

function headSize(text: string, most: number): number {
  if (text.length > 60) return most * 0.62;
  return text.length > 34 ? most * 0.8 : most;
}

function SlideView({slide, layout, focus}: {slide: Slide; layout: LayoutId; focus: string | null}) {
  const {title, points} = slide;
  const titleText = title.text || 'Untitled';
  const isTitleOn = title.id === focus;
  const isEmpty = title.text === '';
  if (layout === 'cover') {
    return (
      <span {...stylex.props(s.paper)}>
        <span {...stylex.props(s.inner, s.coverPaper)}>
          <svg viewBox="0 0 960 540" aria-hidden="true" {...stylex.props(s.sky)}>
            <circle cx="730" cy="300" r="150" fill={SUN} />
            {[300, 334, 368, 402, 436, 470, 504].map((y, i) => (
              <rect key={y} x="540" y={y} width="420" height={8 + i * 3} fill={NAVY} />
            ))}
          </svg>
          <span {...stylex.props(s.head, s.coverHead, s.type(headSize(titleText, 80)), isTitleOn && s.live, isEmpty && s.empty)}>
            {titleText}
          </span>
          {points.map(point => (
            <span key={point.row.id} {...stylex.props(s.coverSub, s.type(24), point.row.id === focus && s.live)}>
              {point.row.text}
            </span>
          ))}
        </span>
      </span>
    );
  }
  if (layout === 'statement') {
    return (
      <span {...stylex.props(s.paper)}>
        <span {...stylex.props(s.inner, s.sunPaper)}>
          <span {...stylex.props(s.head, s.type(headSize(titleText, 88)), isTitleOn && s.live, isEmpty && s.empty)}>
            {titleText}
          </span>
          {points.map(point => (
            <span key={point.row.id} {...stylex.props(s.type(24), point.row.id === focus && s.live)}>
              {point.row.text}
            </span>
          ))}
        </span>
      </span>
    );
  }
  const longest = Math.max(1, ...points.map(point => (asNumber(point.row.text)?.[0] ?? point.row.text).length));
  const bigSize = Math.min(96, (800 / Math.max(1, points.length) - 36) / (longest * 0.52));
  const size = points.length <= 3 ? 28 : points.length <= 5 ? 23 : 17;
  return (
    <span {...stylex.props(s.paper)}>
      <span {...stylex.props(s.inner)}>
        <span {...stylex.props(s.head, s.type(headSize(titleText, 48)), isTitleOn && s.live, isEmpty && s.empty)}>
          {titleText}
        </span>
        {layout === 'numbers' && (
          <span {...stylex.props(s.body, s.bodyMid)}>
            {points.map(point => {
              const [big, small] = asNumber(point.row.text) ?? [point.row.text, ''];
              return (
                <span key={point.row.id} {...stylex.props(s.stat, point.row.id === focus && s.live)}>
                  <span {...stylex.props(s.big, s.type(bigSize))}>{big}</span>
                  <span {...stylex.props(s.soft, s.type(22))}>{small}</span>
                </span>
              );
            })}
          </span>
        )}
        {layout === 'columns' && (
          <span {...stylex.props(s.body)}>
            {points.map(point => (
              <span key={point.row.id} {...stylex.props(s.column)}>
                <span {...stylex.props(s.bar)} />
                <span {...stylex.props(s.strong, s.type(points.length > 2 ? 29 : 36), point.row.id === focus && s.live)}>{point.row.text}</span>
                {point.details.map(detail => (
                  <span key={detail.id} {...stylex.props(s.detail, s.type(points.length > 2 ? 22 : 27), detail.id === focus && s.live)}>
                    {detail.text}
                  </span>
                ))}
              </span>
            ))}
          </span>
        )}
        {layout === 'list' && (
          <span {...stylex.props(s.body, s.bodyDown)}>
            {points.map((point, i) => (
              <span key={point.row.id} {...stylex.props(s.item, s.type(size), point.row.id === focus && s.live)}>
                <span {...stylex.props(s.itemNo)}>{i + 1}</span>
                {point.row.text}
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="#FFC83D" />
      <path d="M7 8.5 h14 M11 14 h10 M11 19.5 h7" stroke="#12314A" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="7" cy="14" r="1.5" fill="#12314A" />
      <circle cx="7" cy="19.5" r="1.5" fill="#12314A" />
    </svg>
  );
}

function minutesFor(rows: Row[], slides: number): number {
  const words = rows.reduce((sum, row) => sum + row.text.split(/\\s+/).filter(Boolean).length, 0);
  return Math.max(1, Math.round((slides * 30 + words * 1.6) / 60));
}

// ============= PAGE =============

export default function SlideOutlineEditor() {
  const [rows, setRows] = useState(OUTLINE);
  const [past, setPast] = useState<Row[][]>([]);
  const [future, setFuture] = useState<Row[][]>([]);
  const [focus, setFocus] = useState('r4');
  const [layouts, setLayouts] = useState<Record<string, LayoutId>>({});
  const [lift, setLift] = useState<{from: number; gap: number | null; top: number} | null>(null);
  const isWide = useMediaQuery('(min-width: 1000px)');
  const lastKey = useRef('');
  const made = useRef(0);
  /** Where the caret goes once the next outline is on the page. */
  const caret = useRef<{id: string; at: number} | null>(null);
  const outlineRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<HTMLUListElement>(null);

  const slides = toSlides(rows);
  const at = Math.max(0, rows.findIndex(row => row.id === focus));
  const row = rows[at];
  const activeIndex = Math.max(0, slides.findIndex(slide => at >= slide.from && at < slide.to));

  /** Edits that share a key, like typing in one line, undo together. */
  function edit(key: string, next: Row[], goTo?: {id: string; at: number}) {
    if (next === rows) return;
    if (key !== lastKey.current) {
      setPast(all => [...all, rows]);
      lastKey.current = key;
    }
    setFuture([]);
    setRows(next);
    if (goTo) {
      caret.current = goTo;
      setFocus(goTo.id);
    }
  }

  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    setFuture([rows, ...future]);
    setRows(last);
    lastKey.current = '';
  }

  function redo() {
    const [next, ...rest] = future;
    if (!next) return;
    setFuture(rest);
    setPast([...past, rows]);
    setRows(next);
    lastKey.current = '';
  }

  function newId(): string {
    made.current += 1;
    return \`new\${made.current}\`;
  }

  function indent(by: 1 | -1, caretAt?: number) {
    const level = row.level + by;
    if (level < 0 || level > 2 || at === 0 || (by === 1 && level > rows[at - 1].level + 1)) return;
    const next = rows.map((item, i) => (i === at ? {...item, level: level as Level} : item));
    edit(\`indent-\${past.length}\`, tidy(next), {id: row.id, at: caretAt ?? row.text.length});
  }

  function shift(by: 1 | -1, caretAt?: number) {
    const from = at;
    const end = blockEnd(rows, from);
    let gap: number;
    if (by === 1) {
      if (end >= rows.length) return;
      gap = row.level === 0 ? blockEnd(rows, end) : end + 1;
    } else {
      gap = from - 1;
      while (row.level === 0 && gap > 0 && rows[gap].level > 0) gap -= 1;
      if (gap < 0 || (row.level > 0 && gap === 0)) return;
    }
    edit(\`shift-\${past.length}\`, moveBlock(rows, from, gap), {id: row.id, at: caretAt ?? row.text.length});
  }

  function removeRow() {
    if (rows.length === 1) return;
    const near = rows[at - 1] ?? rows[at + 1];
    edit(
      \`remove-\${row.id}\`,
      tidy(rows.filter(item => item.id !== row.id)),
      {id: near.id, at: near.text.length},
    );
  }

  function addSlide() {
    const id = newId();
    const {to} = slides[activeIndex];
    edit(\`add-\${id}\`, [...rows.slice(0, to), {id, level: 0, text: ''}, ...rows.slice(to)], {id, at: 0});
  }

  function onKey(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    const box = event.currentTarget;
    const {selectionStart: start, selectionEnd: end} = box;
    const isMod = event.metaKey || event.ctrlKey;
    const isOneLine = box.clientHeight < 40;
    if (isMod && event.key.toLowerCase() === 'z') {
      if (event.shiftKey) redo();
      else undo();
    } else if (event.key === 'Enter') {
      const id = newId();
      const level = (row.level === 0 ? 1 : row.level) as Level;
      const next = [...rows];
      next.splice(at, 1, {...row, text: row.text.slice(0, start)}, {id, level, text: row.text.slice(end)});
      edit(\`enter-\${id}\`, next, {id, at: 0});
    } else if (event.key === 'Tab') {
      indent(event.shiftKey ? -1 : 1, start);
    } else if (event.altKey && event.key === 'ArrowUp') {
      shift(-1, start);
    } else if (event.altKey && event.key === 'ArrowDown') {
      shift(1, start);
    } else if (event.key === 'Backspace' && start === 0 && end === 0 && at > 0) {
      const above = rows[at - 1];
      if (row.level > 1) {
        indent(-1, 0);
      } else {
        // Joins this line onto the one above, and keeps the caret at the seam.
        const next = rows
          .map((item, i) => (i === at - 1 ? {...above, text: above.text + row.text} : item))
          .filter(item => item.id !== row.id);
        edit(\`join-\${row.id}\`, tidy(next), {id: above.id, at: above.text.length});
      }
    } else if (event.key === 'ArrowUp' && isOneLine && at > 0) {
      caret.current = {id: rows[at - 1].id, at: Math.min(start, rows[at - 1].text.length)};
      setFocus(rows[at - 1].id);
    } else if (event.key === 'ArrowDown' && isOneLine && at < rows.length - 1) {
      caret.current = {id: rows[at + 1].id, at: Math.min(start, rows[at + 1].text.length)};
      setFocus(rows[at + 1].id);
    } else {
      return;
    }
    event.preventDefault();
  }

  useEffect(() => {
    const goTo = caret.current;
    if (!goTo) return;
    caret.current = null;
    const box = outlineRef.current?.querySelector<HTMLTextAreaElement>(\`[data-row="\${goTo.id}"] textarea\`);
    box?.focus();
    box?.setSelectionRange(goTo.at, goTo.at);
  }, [rows, focus]);

  useEffect(() => {
    slidesRef.current?.children[activeIndex]?.scrollIntoView({block: 'nearest'});
  }, [activeIndex, isWide]);

  /** The gap closest to the pointer where this block is allowed to land. */
  function findGap(from: number, clientY: number): {gap: number | null; top: number} {
    const root = outlineRef.current;
    if (!root) return {gap: null, top: 0};
    const origin = root.getBoundingClientRect().top;
    const end = blockEnd(rows, from);
    const boxes = rows.map(item => root.querySelector(\`[data-row="\${item.id}"]\`)?.getBoundingClientRect());
    let best: {gap: number | null; top: number; far: number} = {gap: null, top: 0, far: Infinity};
    for (let gap = 0; gap <= rows.length; gap += 1) {
      const isSlide = rows[from].level === 0;
      if (isSlide ? gap < rows.length && rows[gap].level !== 0 : gap === 0) continue;
      const above = boxes[gap - 1];
      const below = boxes[gap];
      const y = above && below ? (above.bottom + below.top) / 2 : (above?.bottom ?? below?.top ?? 0);
      const far = Math.abs(y - clientY);
      if (far < best.far) best = {gap, top: y - origin, far};
    }
    const isHome = best.gap !== null && best.gap >= from && best.gap <= end;
    return {gap: isHome ? null : best.gap, top: best.top};
  }

  function pickUp(event: ReactPointerEvent<HTMLButtonElement>, from: number) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setFocus(rows[from].id);
    setLift({from, gap: null, top: 0});
  }

  function putDown() {
    if (lift && lift.gap !== null) {
      edit(\`drag-\${past.length}\`, moveBlock(rows, lift.from, lift.gap));
    }
    setLift(null);
  }

  const layoutOf = (index: number): LayoutId =>
    layouts[slides[index].title.id] ?? pickLayout(slides[index], index);

  function layoutMenu(index: number) {
    const id = slides[index].title.id;
    const chosen = layouts[id];
    const auto = pickLayout(slides[index], index);
    return (
      <DropdownMenu
        alignment="end"
        button={{label: LAYOUT_NAMES[chosen ?? auto], variant: 'ghost', size: 'sm'}}
        items={[
          {
            label: 'Match what I write',
            description: LAYOUT_NAMES[auto],
            endContent: chosen ? undefined : <Icon icon={CheckIcon} size="sm" />,
            onClick: () => setLayouts(({[id]: _, ...rest}) => rest),
          },
          {type: 'divider'},
          ...(Object.keys(LAYOUT_NAMES) as LayoutId[]).map(layout => ({
            label: LAYOUT_NAMES[layout],
            endContent: chosen === layout ? <Icon icon={CheckIcon} size="sm" /> : undefined,
            onClick: () => setLayouts(all => ({...all, [id]: layout})),
          })),
        ]}
      />
    );
  }

  const canIndent = at > 0 && row.level < 2 && row.level < rows[at - 1].level + 1;
  const tools = (
    <div role="toolbar" aria-label="Move this line" {...stylex.props(s.tools, isWide && s.toolsTop)}>
      <IconButton
        label="Pull out"
        tooltip="Pull out (Shift Tab)"
        variant="ghost"
        isDisabled={at === 0 || row.level === 0}
        icon={<Icon icon={IndentDecreaseIcon} size="sm" />}
        onClick={() => indent(-1)}
      />
      <IconButton
        label="Push in"
        tooltip="Push in (Tab)"
        variant="ghost"
        isDisabled={!canIndent}
        icon={<Icon icon={IndentIncreaseIcon} size="sm" />}
        onClick={() => indent(1)}
      />
      <IconButton
        label="Move up"
        tooltip="Move up (Alt ↑)"
        variant="ghost"
        isDisabled={at === 0 || (row.level > 0 && at === 1)}
        icon={<Icon icon={ArrowUpIcon} size="sm" />}
        onClick={() => shift(-1)}
      />
      <IconButton
        label="Move down"
        tooltip="Move down (Alt ↓)"
        variant="ghost"
        isDisabled={blockEnd(rows, at) >= rows.length}
        icon={<Icon icon={ArrowDownIcon} size="sm" />}
        onClick={() => shift(1)}
      />
      <IconButton
        label="Delete line"
        tooltip="Delete line"
        variant="ghost"
        isDisabled={rows.length === 1}
        icon={<Icon icon={Trash2Icon} size="sm" />}
        onClick={removeRow}
      />
      {isWide && (
        <span {...stylex.props(s.toolsEnd)}>
          {row.level === 0 ? 'Slide title' : row.level === 1 ? 'Point' : 'Detail'}
        </span>
      )}
    </div>
  );

  const liftEnd = lift ? blockEnd(rows, lift.from) : 0;

  const outline = (
    <div ref={outlineRef} {...stylex.props(s.outline)}>
      {slides.map((slide, index) => {
        const isOn = index === activeIndex;
        return (
          <section
            key={slide.title.id}
            aria-label={\`Slide \${index + 1}\`}
            {...stylex.props(s.group, isOn && s.groupOn)}>
            <span aria-hidden="true" {...stylex.props(s.number, isOn && s.numberOn)}>
              {index + 1}
            </span>
            {rows.slice(slide.from, slide.to).map((item, offset) => {
              const i = slide.from + offset;
              const isLifted = lift !== null && i >= lift.from && i < liftEnd;
              const isTitle = item.level === 0;
              const isDeep = item.level === 2;
              return (
                <div
                  key={item.id}
                  data-row={item.id}
                  {...stylex.props(s.row, isDeep && s.rowDeep, isLifted && s.rowLifted)}>
                  {!isTitle && <span aria-hidden="true" {...stylex.props(s.dot, isDeep && s.dotDeep)} />}
                  <div
                    {...stylex.props(
                      s.field,
                      isTitle ? s.titleText : isDeep ? s.deepText : s.pointText,
                    )}>
                    <span aria-hidden="true" {...stylex.props(s.ghost)}>
                      {item.text}{' '}
                    </span>
                    <textarea
                      rows={1}
                      aria-label={isTitle ? \`Title of slide \${index + 1}\` : isDeep ? 'Detail' : 'Point'}
                      placeholder={isTitle ? 'Slide title' : 'Write a point'}
                      value={item.text}
                      onFocus={() => setFocus(item.id)}
                      onChange={event => {
                        const text = event.target.value.replace(/\\n/g, ' ');
                        edit(
                          \`type-\${item.id}\`,
                          rows.map(one => (one.id === item.id ? {...one, text} : one)),
                        );
                      }}
                      onKeyDown={onKey}
                      {...stylex.props(
                        s.input,
                        isTitle ? s.titleText : isDeep ? s.deepText : s.pointText,
                      )}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={\`Drag \${item.text || 'empty line'}\`}
                    {...stylex.props(s.grip)}
                    onPointerDown={event => pickUp(event, i)}
                    onPointerMove={event => {
                      if (lift) setLift({from: lift.from, ...findGap(lift.from, event.clientY)});
                    }}
                    onPointerUp={putDown}
                    onPointerCancel={() => setLift(null)}>
                    <Icon icon={GripVerticalIcon} size="sm" color="inherit" />
                  </button>
                </div>
              );
            })}
          </section>
        );
      })}
      {lift && lift.gap !== null && <span {...stylex.props(s.drop, s.dropAt(lift.top))} />}
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.titles)}>
                <h1 {...stylex.props(s.h1)}>New customer playbook</h1>
                <p {...stylex.props(s.sub)}>
                  {slides.length} {slides.length === 1 ? 'slide' : 'slides'}, about{' '}
                  {minutesFor(rows, slides.length)} minutes
                </p>
              </div>
              <IconButton
                label="Undo"
                tooltip="Undo"
                variant="ghost"
                isDisabled={past.length === 0}
                icon={<Icon icon={Undo2Icon} size="sm" />}
                onClick={undo}
              />
              {isWide && (
                <IconButton
                  label="Redo"
                  tooltip="Redo"
                  variant="ghost"
                  isDisabled={future.length === 0}
                  icon={<Icon icon={Redo2Icon} size="sm" />}
                  onClick={redo}
                />
              )}
              <Button
                label={isWide ? 'Add slide' : 'Slide'}
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" color="inherit" />}
                onClick={addSlide}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Outline">
            {isWide ? (
              tools
            ) : (
              <div {...stylex.props(s.pinned)}>
                <div {...stylex.props(s.pinnedShot)}>
                  <SlideView slide={slides[activeIndex]} layout={layoutOf(activeIndex)} focus={focus} />
                  <div {...stylex.props(s.shotFoot)}>
                    <span {...stylex.props(s.shotNo)}>
                      Slide {activeIndex + 1} of {slides.length}
                    </span>
                    <span {...stylex.props(s.shotEnd)}>{layoutMenu(activeIndex)}</span>
                  </div>
                </div>
              </div>
            )}
            {outline}
          </LayoutContent>
        }
        end={
          isWide ? (
            <LayoutPanel hasDivider width="50%" padding={0} role="complementary" label="Slides">
              <ul ref={slidesRef} {...stylex.props(s.slides)}>
                {slides.map((slide, index) => {
                  const isOn = index === activeIndex;
                  return (
                    <li key={slide.title.id} {...stylex.props(s.shot)}>
                      <button
                        type="button"
                        aria-label={\`Write slide \${index + 1}\`}
                        aria-current={isOn ? 'true' : undefined}
                        {...stylex.props(s.open, isOn && s.openOn)}
                        onClick={() => {
                          caret.current = {id: slide.title.id, at: slide.title.text.length};
                          setFocus(slide.title.id);
                        }}>
                        <SlideView slide={slide} layout={layoutOf(index)} focus={isOn ? focus : null} />
                      </button>
                      <div {...stylex.props(s.shotFoot)}>
                        <span {...stylex.props(s.shotNo)}>{index + 1}</span>
                        <span {...stylex.props(s.shotEnd)}>{layoutMenu(index)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          ) : undefined
        }
        footer={
          isWide ? undefined : (
            <LayoutFooter hasDivider padding={0}>
              {tools}
            </LayoutFooter>
          )
        }
      />
    </div>
  );
}
`;export{e as default};