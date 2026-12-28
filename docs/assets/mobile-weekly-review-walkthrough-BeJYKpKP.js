var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sevenfold, clearing the week one card at a time.
 *
 * Frame: a paper fan with seven folds, one for each part of the review, colouring in
 * as you go | one thing to decide | four answers under your thumb.
 *
 * Do it, do it later, hand it off or let it go. Letting go of a project takes its old
 * tasks with it, and you can watch that fold empty before you get there. When the fan
 * is full it opens into the week you just chose.
 *
 * Responsive contract: one 430px column at every width, full height. The card takes
 * whatever is left between the fan and the four answers.
 *
 * Color policy: tokens throughout, with one olive for the fan and everything done.
 *
 * Fixture policy: twenty-six fixed things. No clock is read.
 */

import {useRef, useState} from 'react';
import type {CSSProperties, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ClockIcon, LeafIcon, SendIcon, Undo2Icon, ZapIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const PALETTE = {
  '--stage': 'light-dark(#F5F5EA, #15170F)',
  '--card': 'light-dark(#FFFFFF, #262A1D)',
  '--card-under': 'light-dark(#FAFAF1, #1E2217)',
  '--color-accent': 'light-dark(#44690F, #B9DC7A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B2A05)',
  '--color-accent-muted': 'light-dark(#DFE9C8, #333F1E)',
  '--fold-a': 'light-dark(#FFFFFF, #31362A)',
  '--fold-b': 'light-dark(#E9EAD9, #282D21)',
  '--ink-a': 'light-dark(#5E8A1C, #B9DC7A)',
  '--ink-b': 'light-dark(#4B7212, #A0C661)',
  '--rib': 'light-dark(#C5C7AE, #474D3B)',
  '--go': 'light-dark(#A8391A, #FF9E7E)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= THE WEEK =============

interface Thing {
  id: string;
  title: string;
  note: string;
  /** The project it belongs to. */
  of?: string;
}

interface Fold {
  name: string;
  things: Thing[];
}

const FOLDS: Fold[] = [
  {
    name: 'Empty the inbox',
    things: [
      {id: 'i1', title: 'Photo of a whiteboard', note: 'You don’t know whose whiteboard'},
      {id: 'i2', title: 'Renew the car sticker', note: 'Runs out October 31'},
      {id: 'i3', title: 'Ask Lena about the cabin', note: 'Second weekend, or the third'},
      {id: 'i4', title: 'Article on needing less sleep', note: 'Saved at 1:40 AM'},
      {id: 'i5', title: 'Voice memo, nine seconds', note: 'Mostly wind'},
    ],
  },
  {
    name: 'Look back at last week',
    things: [
      {id: 'l1', title: 'Lunch with Marcus', note: 'Tuesday. You said you’d send the book'},
      {id: 'l2', title: 'Dentist', note: 'Wednesday. They want you back in six months'},
      {id: 'l3', title: 'Pitch at Northwind', note: 'Thursday. They need a number by Friday'},
    ],
  },
  {
    name: 'Check your projects',
    things: [
      {id: 'garage', title: 'Rebuild the garage', note: 'Three tasks, untouched since August'},
      {id: 'p2', title: 'Grandma’s eightieth', note: 'Six weeks away, no room booked'},
      {id: 'p3', title: 'Learn enough Portuguese', note: 'Eleven days in a row'},
      {id: 'p4', title: 'New site for the choir', note: 'Waiting on you for the photos'},
    ],
  },
  {
    name: 'Face the old ones',
    things: [
      {id: 'o1', title: 'Measure the garage door', note: '47 days old, for the garage', of: 'garage'},
      {id: 'o2', title: 'Get a price for shelving', note: '52 days old, for the garage', of: 'garage'},
      {id: 'o3', title: 'Ask Ed about a dumpster', note: '61 days old, for the garage', of: 'garage'},
      {id: 'o4', title: 'Cancel the old gym', note: '74 days old, $39 each month'},
      {id: 'o5', title: 'Print the baby photos', note: '118 days old. The baby walks now'},
    ],
  },
  {
    name: 'Chase what you’re owed',
    things: [
      {id: 'w1', title: 'Passport office', note: 'Sent it off August 29'},
      {id: 'w2', title: 'Tomas, about the invoice', note: 'Said “tomorrow” nine days ago'},
      {id: 'w3', title: 'Landlord, about the boiler', note: 'It’s getting colder'},
    ],
  },
  {
    name: 'Open the someday drawer',
    things: [
      {id: 's1', title: 'Kayak the whole river', note: 'In the drawer since 2023'},
      {id: 's2', title: 'A shed with a window', note: 'In the drawer since spring'},
      {id: 's3', title: 'Read the long Russian one', note: 'On page 31'},
    ],
  },
  {
    name: 'Look at next week',
    things: [
      {id: 'n1', title: 'Pack for Lisbon', note: 'Flight is Wednesday, 6:10 AM'},
      {id: 'n2', title: 'Parents’ evening', note: 'Thursday at 5, slot 14'},
      {id: 'n3', title: 'An empty Friday', note: 'Keep it that way'},
    ],
  },
];

const ALL = FOLDS.flatMap(fold => fold.things);

type Verb = 'do' | 'later' | 'hand' | 'drop';

const VERBS: Record<Verb, {label: string; icon: LucideIcon; done: string}> = {
  do: {label: 'Do it', icon: ZapIcon, done: 'to do'},
  later: {label: 'Later', icon: ClockIcon, done: 'later'},
  hand: {label: 'Hand off', icon: SendIcon, done: 'handed off'},
  drop: {label: 'Let go', icon: LeafIcon, done: 'let go'},
};
const VERB_ORDER: Verb[] = ['drop', 'hand', 'later', 'do'];

type Answers = Record<string, Verb>;

const leftIn = (fold: Fold, answers: Answers) => fold.things.filter(thing => !answers[thing.id]);

// ============= FAN =============

const W = 390;
const H = 204;
const CX = 195;
const CY = 190;
const INNER = 34;
const OUTER = 160;
const SPAN = 24.4;
const FIRST = 180 + (180 - SPAN * 7) / 2;

const polar = (radius: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [CX + Math.cos(a) * radius, CY + Math.sin(a) * radius];
};
const point = ([x, y]: [number, number]) => \`\${x.toFixed(1)} \${y.toFixed(1)}\`;

/** Half of one fold, out to a given radius. */
function facet(index: number, half: 0 | 1, outer: number): string {
  const from = FIRST + index * SPAN + (half * SPAN) / 2;
  const to = from + SPAN / 2;
  const peak = outer + 9 * ((outer - INNER) / (OUTER - INNER));
  const [near, far] = half === 0 ? [outer, peak] : [peak, outer];
  return \`M\${point(polar(INNER, from))}L\${point(polar(near, from))}L\${point(polar(far, to))}L\${point(polar(INNER, to))}Z\`;
}

const f = stylex.create({
  fan: {position: 'relative', flexShrink: 0},
  svg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  leaf: {
    cursor: 'pointer',
    transitionProperty: 'transform',
    transitionDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  ink: {transitionProperty: 'd, opacity', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  hit: {position: 'absolute', width: '48px', height: '56px', transform: 'translate(-50%, -50%)', borderRadius: '16px'},
});

function Fan({answers, current, onPick}: {answers: Answers; current: number; onPick: (index: number) => void}) {
  return (
    <nav aria-label="Parts of the review" {...stylex.props(f.fan)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(f.svg)}>
        {[...FOLDS.keys()].sort((a, b) => Number(a === current) - Number(b === current)).map(i => {
          const fold = FOLDS[i];
          const left = leftIn(fold, answers).length;
          const progress = 1 - left / fold.things.length;
          const middle = FIRST + (i + 0.5) * SPAN;
          const isNow = i === current;
          const [dx, dy] = polar(isNow ? 9 : 0, middle);
          const reach = INNER + (OUTER - INNER) * progress;
          const [tx, ty] = polar(122, middle);
          const isInked = progress > 0.62;
          return (
            <g key={fold.name} {...stylex.props(f.leaf)} style={{transform: \`translate(\${(dx - CX).toFixed(1)}px, \${(dy - CY).toFixed(1)}px)\`}} onClick={() => onPick(i)}>
              <path d={facet(i, 0, OUTER)} fill="var(--fold-a)" />
              <path d={facet(i, 1, OUTER)} fill="var(--fold-b)" />
              <path d={facet(i, 0, reach)} fill="var(--ink-a)" opacity={progress === 0 ? 0 : 1} {...stylex.props(f.ink)} />
              <path d={facet(i, 1, reach)} fill="var(--ink-b)" opacity={progress === 0 ? 0 : 1} {...stylex.props(f.ink)} />
              <path
                d={\`M\${point(polar(INNER, middle - SPAN / 2))}L\${point(polar(OUTER, middle - SPAN / 2))}L\${point(polar(OUTER + 9, middle))}L\${point(polar(OUTER, middle + SPAN / 2))}L\${point(polar(INNER, middle + SPAN / 2))}Z\`}
                fill="none"
                stroke={isNow ? 'var(--color-text-primary)' : 'var(--rib)'}
                strokeWidth={isNow ? 2.500 : 1}
                strokeLinejoin="round"
              />
              {left > 0 ? (
                <text x={tx} y={ty + 6.500} textAnchor="middle" fontSize="19" fontWeight="700" fill={isInked ? 'var(--color-on-accent)' : 'var(--color-text-primary)'}>
                  {left}
                </text>
              ) : (
                <path d={\`M\${tx - 7} \${ty}l5 5.500 9-11\`} fill="none" stroke="var(--color-on-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </g>
          );
        })}
        <path d={\`M\${CX - 30} \${CY + 14}V\${CY}A30 30 0 0 1 \${CX + 30} \${CY}V\${CY + 14}Z\`} fill="var(--stage)" />
        <circle cx={CX} cy={CY - 6} r="9" fill="var(--color-accent)" />
        <circle cx={CX} cy={CY - 6} r="3" fill="var(--stage)" />
      </svg>
      {FOLDS.map((fold, i) => {
        const [x, y] = polar(122, FIRST + (i + 0.5) * SPAN);
        return (
          <button
            key={fold.name}
            type="button"
            aria-current={i === current ? 'step' : undefined}
            aria-label={\`\${fold.name}, \${leftIn(fold, answers).length} left\`}
            {...stylex.props(shell.tap, f.hit)}
            style={{left: \`\${(x / W) * 100}%\`, top: \`\${(y / H) * 100}%\`}}
            onClick={() => onPick(i)}
          />
        );
      })}
    </nav>
  );
}

// ============= CARD =============

const c = stylex.create({
  stack: {position: 'relative', flexGrow: 1, minHeight: '190px', marginInline: '20px', marginBlockEnd: '34px'},
  card: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: '6px',
    padding: '24px',
    borderRadius: '28px',
    transformOrigin: 'bottom center',
    backgroundColor: 'var(--card)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)',
    touchAction: 'pan-y',
    userSelect: 'none',
    cursor: 'grab',
  },
  settle: {transitionProperty: 'transform', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  under1: {transform: 'translateY(10px) scale(0.95)', backgroundColor: 'var(--card-under)', cursor: 'default'},
  under2: {transform: 'translateY(20px) scale(0.9)', backgroundColor: 'var(--card-under)', cursor: 'default'},
  rise: {
    animationName: stylex.keyframes({from: {transform: 'translateY(10px) scale(0.95)'}}),
    animationDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'var(--ease-standard)',
  },
  gone: {pointerEvents: 'none', animationDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '1ms'}, animationFillMode: 'forwards', animationTimingFunction: 'var(--ease-exit)'},
  goDo: {animationName: stylex.keyframes({to: {transform: 'translate(120%, -4%) rotate(14deg)', opacity: 0}})},
  goLater: {animationName: stylex.keyframes({to: {transform: 'translate(34%, -90%) rotate(5deg)', opacity: 0}})},
  goHand: {animationName: stylex.keyframes({to: {transform: 'translate(-34%, -90%) rotate(-5deg)', opacity: 0}})},
  goDrop: {animationName: stylex.keyframes({to: {transform: 'translate(-120%, 12%) rotate(-16deg)', opacity: 0}})},
  art: {display: 'block', alignSelf: 'flex-start', flexGrow: 1, flexShrink: 1, minHeight: 0, maxHeight: '148px', width: '148px', marginBlockEnd: 'auto', marginInlineStart: '-6px'},
  title: {margin: 0, fontSize: '31px', lineHeight: '37px', fontWeight: 700, letterSpacing: '-0.03em', textWrap: 'balance'},
  note: {margin: 0, fontSize: '17px', lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  stamp: {
    position: 'absolute',
    top: '22px',
    paddingInline: '12px',
    paddingBlock: '4px',
    borderRadius: '10px',
    borderWidth: '3px',
    borderStyle: 'solid',
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 750,
  },
  stampDo: {insetInlineStart: '22px', color: 'var(--color-accent)', borderColor: 'var(--color-accent)', transform: 'rotate(-6deg)'},
  stampDrop: {insetInlineEnd: '22px', color: 'var(--go)', borderColor: 'var(--go)', transform: 'rotate(6deg)'},
});

const GONE: Record<Verb, stylex.StyleXStyles> = {do: c.goDo, later: c.goLater, hand: c.goHand, drop: c.goDrop};

/** One small picture for each fold. */
function Art({fold}: {fold: number}) {
  const a = 'var(--ink-a)';
  const b = 'var(--ink-b)';
  const pale = 'var(--color-accent-muted)';
  const paper = {fill: 'var(--fold-a)', stroke: 'var(--rib)', strokeWidth: 2, strokeLinejoin: 'round' as const};
  const clay = '#DB7A4C';
  return (
    <svg viewBox="0 0 120 120" preserveAspectRatio="xMinYMid meet" aria-hidden="true" {...stylex.props(c.art)}>
      {fold === 0 && (
        <g>
          <path d="M34 20l44-8 8 44-44 8Z" {...paper} />
          <path d="M43 27l26-5M45 37l26-5" stroke={clay} strokeWidth="4" strokeLinecap="round" />
          <path d="M26 34h54v36H26Z" {...paper} />
          <path d="M35 45h34M35 55h22" stroke={b} strokeWidth="4" strokeLinecap="round" />
          <path d="M10 62h28c2 12 32 12 34 0h38v38a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z" fill={a} />
          <path d="M10 84h100v16a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z" fill={b} />
        </g>
      )}
      {fold === 1 && (
        <g>
          <rect x="12" y="22" width="92" height="82" rx="10" {...paper} />
          <path d="M12 44V32a10 10 0 0 1 10-10h72a10 10 0 0 1 10 10v12Z" fill={a} />
          <path d="M36 12v18M80 12v18" stroke={b} strokeWidth="7" strokeLinecap="round" />
          <g fill={pale}>
            <rect x="22" y="54" width="18" height="18" rx="5" />
            <rect x="49" y="54" width="18" height="18" rx="5" />
            <rect x="76" y="54" width="18" height="18" rx="5" />
            <rect x="22" y="79" width="18" height="18" rx="5" />
          </g>
          <path d="M25 63l5 5 8-10M52 63l5 5 8-10" fill="none" stroke={b} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="85" cy="63" r="13" fill="none" stroke={clay} strokeWidth="4.500" />
        </g>
      )}
      {fold === 2 && (
        <g>
          <path d="M10 104V46l50-30 50 30v58Z" fill={pale} />
          <path d="M6 50L60 16l54 34" fill="none" stroke={b} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M28 104V60h64v44" {...paper} />
          <path d="M28 71h64M28 82h64M28 93h64" stroke="var(--rib)" strokeWidth="2" />
          <path d="M80 34l24 62M98 28L74 98" stroke={clay} strokeWidth="6" strokeLinecap="round" />
          <path d="M80 60h20M77 76h24" stroke={clay} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {fold === 3 && (
        <g>
          <path d="M28 14h64M28 106h64" stroke={b} strokeWidth="9" strokeLinecap="round" />
          <path d="M36 19h48c0 26-19 30-19 41s19 15 19 41H36c0-26 19-30 19-41S36 45 36 19Z" {...paper} />
          <path d="M43 36h34c-4 12-14 15-15 23h-4c-1-8-11-11-15-23ZM40 101c2-16 14-20 20-24 6 4 18 8 20 24Z" fill={clay} />
          <path d="M60 58v22" stroke={clay} strokeWidth="3" />
          <path d="M92 18c10 8 14 18 14 30M92 18l18 6M96 26c6 0 10 0 14-2M101 36c4 0 7-2 9-6" fill="none" stroke="var(--rib)" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {fold === 4 && (
        <g>
          <path d="M10 60h22M4 76h22M14 92h16" stroke="var(--rib)" strokeWidth="5" strokeLinecap="round" />
          <g transform="rotate(-10 72 62)">
            <rect x="34" y="32" width="78" height="58" rx="8" {...paper} />
            <path d="M36 36l37 30 37-30" fill="none" stroke={b} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="73" cy="66" r="11" fill={clay} />
          </g>
        </g>
      )}
      {fold === 5 && (
        <g>
          <path d="M44 48c-4-20 6-34 20-38-2 14 6 20 2 38Z" fill={clay} />
          <path d="M66 50l10-34 14 4-8 30Z" {...paper} />
          <path d="M30 50c-6-14-2-22 6-26 2 8 8 14 6 26Z" fill={a} />
          <rect x="8" y="46" width="104" height="60" rx="9" fill={a} />
          <rect x="16" y="56" width="88" height="42" rx="6" fill={b} />
          <circle cx="60" cy="77" r="7" fill="var(--fold-a)" />
        </g>
      )}
      {fold === 6 && (
        <g>
          <path d="M44 36V22a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v14" fill="none" stroke={b} strokeWidth="7" />
          <rect x="12" y="34" width="96" height="70" rx="12" fill={a} />
          <path d="M32 34v70M88 34v70" stroke={b} strokeWidth="8" />
          <g transform="rotate(12 72 72)">
            <rect x="56" y="58" width="34" height="24" rx="4" fill={clay} />
            <path d="M62 66h22M62 74h13" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          </g>
          <circle cx="30" cy="108" r="5" fill={b} />
          <circle cx="90" cy="108" r="5" fill={b} />
        </g>
      )}
    </svg>
  );
}

const foldOf = (thing: Thing) => FOLDS.findIndex(fold => fold.things.includes(thing));

function CardFace({thing}: {thing: Thing}) {
  return (
    <>
      <Art fold={foldOf(thing)} />
      <Heading level={3} xstyle={c.title}>
        {thing.title}
      </Heading>
      <p {...stylex.props(c.note)}>{thing.note}</p>
    </>
  );
}

function TopCard({thing, onAnswer}: {thing: Thing; onAnswer: (verb: Verb) => void}) {
  const from = useRef<number | null>(null);
  const [dx, setDx] = useState(0);
  const [isHeld, setIsHeld] = useState(false);
  const end = (event: PointerEvent) => {
    if (from.current == null) return;
    const moved = event.clientX - from.current;
    from.current = null;
    setIsHeld(false);
    if (moved > 110) onAnswer('do');
    else if (moved < -110) onAnswer('drop');
    else setDx(0);
  };
  return (
    <div {...stylex.props(!isHeld && dx === 0 && c.rise)} style={{position: 'absolute', inset: 0}}>
      <article
        aria-live="polite"
        {...stylex.props(c.card, !isHeld && c.settle)}
        style={{transform: \`translateX(\${dx}px) rotate(\${dx / 24}deg)\`}}
        onPointerDown={event => {
          from.current = event.clientX;
          setIsHeld(true);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          if (from.current != null) setDx(event.clientX - from.current);
        }}
        onPointerUp={end}
        onPointerCancel={() => {
          from.current = null;
          setIsHeld(false);
          setDx(0);
        }}>
        {dx > 24 && (
          <span {...stylex.props(c.stamp, c.stampDo)} style={{opacity: Math.min(1, dx / 110)}}>
            Do it
          </span>
        )}
        {dx < -24 && (
          <span {...stylex.props(c.stamp, c.stampDrop)} style={{opacity: Math.min(1, -dx / 110)}}>
            Let go
          </span>
        )}
        <CardFace thing={thing} />
      </article>
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  head: {display: 'flex', alignItems: 'baseline', gap: '12px', paddingInline: '20px', paddingBlock: '10px 14px', flexShrink: 0},
  verbs: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', flexShrink: 0, paddingInline: '12px', paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))'},
  verb: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px', paddingBlock: '4px', borderRadius: '18px', textAlign: 'center', fontSize: '15px', lineHeight: '20px', fontWeight: 600},
  disc: {display: 'grid', placeItems: 'center', width: '64px', height: '64px', borderRadius: '32px', backgroundColor: 'var(--card)', boxShadow: '0 0 0 1px var(--color-border), var(--shadow-low)'},
  discDo: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  discDrop: {color: 'var(--go)'},
  aside: {flexShrink: 0, marginInline: '20px', marginBlockEnd: '12px', paddingInline: '16px', paddingBlock: '10px', borderRadius: '16px', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)', fontSize: '15px', lineHeight: '21px'},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px', paddingInline: '16px', paddingBlock: '14px 8px', flexShrink: 0},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBlock: '10px', borderRadius: '18px', backgroundColor: 'var(--color-overlay-hover)', fontSize: '14px', lineHeight: '18px', textAlign: 'center'},
  tabOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  number: {fontSize: '28px', lineHeight: '34px', fontWeight: 750, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '20px', paddingBlockEnd: '20px'},
  row: {paddingBlock: '11px', borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  name: {display: 'block', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map(i => {
        const a = ((192 + i * 26) * Math.PI) / 180;
        return <path key={i} d={\`M\${14 + Math.cos(a) * 5} \${21 + Math.sin(a) * 5}L\${14 + Math.cos(a) * 14} \${21 + Math.sin(a) * 14}\`} stroke="var(--color-accent)" strokeWidth="3.400" strokeLinecap="round" />;
      })}
      <circle cx="14" cy="22" r="2.600" fill="var(--color-accent)" />
    </svg>
  );
}

// ============= PAGE =============

const EMPTY: Record<Verb, string> = {do: 'Nothing to do. Really?', later: 'Nothing put off.', hand: 'Nobody else is on the hook.', drop: 'You kept everything.'};

export default function MobileWeeklyReviewWalkthrough() {
  const [answers, setAnswers] = useState<Answers>({i1: 'drop', i2: 'do'});
  const [past, setPast] = useState<{answers: Answers; fold: number}[]>([{answers: {i1: 'drop'}, fold: 0}]);
  const [foldIndex, setFoldIndex] = useState(0);
  const [leaving, setLeaving] = useState<{thing: Thing; verb: Verb} | null>(null);
  const [aside, setAside] = useState('');
  const [shown, setShown] = useState<Verb>('do');

  const left = ALL.filter(thing => !answers[thing.id]).length;
  const fold = FOLDS[foldIndex];
  const waiting = leftIn(fold, answers);
  const top = waiting[0];
  const isOver = left === 0;

  const answer = (verb: Verb) => {
    if (!top) return;
    const next: Answers = {...answers, [top.id]: verb};
    const children = verb === 'drop' ? ALL.filter(thing => thing.of === top.id && !answers[thing.id]) : [];
    for (const child of children) next[child.id] = 'drop';
    setAside(children.length > 0 ? \`\${['', 'One old task', 'Two old tasks', 'Three old tasks'][children.length]} went with it.\` : '');
    setPast(all => [...all, {answers, fold: foldIndex}]);
    setAnswers(next);
    setLeaving({thing: top, verb});
    if (leftIn(fold, next).length === 0) {
      const after = [...FOLDS.keys()].map(i => (foldIndex + 1 + i) % FOLDS.length).find(i => leftIn(FOLDS[i], next).length > 0);
      if (after != null) setFoldIndex(after);
    }
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setAnswers(last.answers);
    setFoldIndex(last.fold);
    setPast(all => all.slice(0, -1));
    setLeaving(null);
    setAside('');
  };

  const chosen = ALL.filter(thing => answers[thing.id] === shown);

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Mark />
          <Heading level={1} xstyle={[shell.grow, shell.brand]}>
            {isOver ? 'The week is clear' : \`\${left} to go\`}
          </Heading>
          <IconButton label="Take back the last one" variant="ghost" isDisabled={past.length === 0} icon={<Icon icon={Undo2Icon} size="md" />} xstyle={shell.round} onClick={undo} />
        </header>
        <Fan answers={answers} current={isOver ? -1 : foldIndex} onPick={index => {
            if (isOver) return;
            setFoldIndex(index);
            setAside('');
          }} />

        {isOver ? (
          <>
            <div role="tablist" aria-label="What you decided" {...stylex.props(s.tabs)}>
              {(['do', 'later', 'hand', 'drop'] as Verb[]).map(verb => (
                <button key={verb} type="button" role="tab" aria-selected={shown === verb} {...stylex.props(shell.tap, s.tab, shown === verb && s.tabOn)} onClick={() => setShown(verb)}>
                  <span {...stylex.props(s.number)}>{ALL.filter(thing => answers[thing.id] === verb).length}</span>
                  {VERBS[verb].done}
                </button>
              ))}
            </div>
            <main {...stylex.props(shell.scroll)}>
              <ul {...stylex.props(s.list)}>
                {chosen.length === 0 && <li {...stylex.props(shell.note)}>{EMPTY[shown]}</li>}
                {chosen.map(thing => (
                  <li key={thing.id} {...stylex.props(s.row)}>
                    <span {...stylex.props(s.name)}>{thing.title}</span>
                    <span {...stylex.props(shell.note)}>{thing.note}</span>
                  </li>
                ))}
              </ul>
            </main>
            <footer {...stylex.props(shell.dock)}>
              <Button
                label="Fold it up until next Sunday"
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => {
                  setAnswers({});
                  setPast([]);
                  setFoldIndex(0);
                  setLeaving(null);
                }}
              />
            </footer>
          </>
        ) : (
          <>
            <div {...stylex.props(s.head)}>
              <Heading level={2} xstyle={[shell.grow, shell.section]}>
                {fold.name}
              </Heading>
              <span {...stylex.props(shell.note)}>
                {waiting.length === 0 ? 'Clear' : \`\${fold.things.length - waiting.length + 1} of \${fold.things.length}\`}
              </span>
            </div>
            {aside && (
              <p role="status" {...stylex.props(s.aside)}>
                {aside}
              </p>
            )}
            <main {...stylex.props(c.stack)}>
              {waiting.length > 2 && <div aria-hidden="true" {...stylex.props(c.card, c.under2)} />}
              {waiting.length > 1 && <div aria-hidden="true" {...stylex.props(c.card, c.under1)} />}
              {top ? (
                <TopCard key={top.id} thing={top} onAnswer={answer} />
              ) : (
                <div {...stylex.props(c.card)}>
                  <Heading level={3} xstyle={c.title}>
                    Nothing left in this fold
                  </Heading>
                  <p {...stylex.props(c.note)}>Pick one that still has a number on it.</p>
                </div>
              )}
              {leaving && (
                <div key={\`gone-\${leaving.thing.id}\`} aria-hidden="true" {...stylex.props(c.card, c.gone, GONE[leaving.verb])} onAnimationEnd={() => setLeaving(null)}>
                  <CardFace thing={leaving.thing} />
                </div>
              )}
            </main>
            <div role="group" aria-label="Decide" {...stylex.props(s.verbs)}>
              {VERB_ORDER.map(verb => (
                <button key={verb} type="button" disabled={!top} {...stylex.props(shell.tap, s.verb)} onClick={() => answer(verb)}>
                  <span {...stylex.props(s.disc, verb === 'do' && s.discDo, verb === 'drop' && s.discDrop)}>
                    <Icon icon={VERBS[verb].icon} size="lg" />
                  </span>
                  {VERBS[verb].label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
`;export{e as default};