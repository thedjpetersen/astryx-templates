var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Venn, Mutual Window Finder: paint when you're free, see when you both are.
 *
 * Frame: header with the two of you | how many evenings line up | this week or
 * next | the week as seven columns of evening hours, your time leaning left,
 * theirs leaning right, solid where they meet | the openings, spelled out | dock
 * to ask for the one you picked.
 *
 * The hours you paint are the only state. Openings are the runs where both of you
 * are free, worked out again on every stroke, so an evening can appear under your
 * thumb while you are still dragging.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one color per person and a third for both. Side and
 * width carry the same meaning as color.
 *
 * Fixture policy: opens on the week of Monday, July 6. No clock is read.
 */

import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = [5, 6, 7, 8, 9, 10];
type Week = 'this' | 'next';
const FIRST: Record<Week, number> = {this: 6, next: 13};

/** Free hours per day, Monday first. Each number is the hour it starts, PM. */
const JORDAN: Record<Week, number[][]> = {
  this: [[7, 8], [], [5, 6], [7, 8, 9, 10], [6, 7], [5, 6, 7, 8, 9, 10], [6, 7]],
  next: [[], [8, 9], [8, 9], [], [5, 6, 7, 8], [7, 8, 9, 10], [5]],
};
const YOURS: Record<Week, number[][]> = {
  this: [[7, 8], [], [8, 9], [], [6, 7, 8], [], [8, 9]],
  next: [[], [6, 7, 8, 9], [], [], [], [], []],
};

interface Opening {
  week: Week;
  day: number;
  from: number;
  to: number;
}

function runsOf(hours: number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const hour of HOURS) {
    if (!hours.includes(hour)) continue;
    const last = runs[runs.length - 1];
    if (last && last[1] === hour) last[1] = hour + 1;
    else runs.push([hour, hour + 1]);
  }
  return runs;
}

function openingsIn(week: Week, yours: number[][]): Opening[] {
  return DAYS.flatMap((_, day) =>
    runsOf(yours[day].filter(hour => JORDAN[week][day].includes(hour))).map(([from, to]) => ({week, day, from, to})),
  );
}

const idOf = (each: Opening) => \`\${each.week}-\${each.day}-\${each.from}\`;
const dateOf = (each: Opening) => \`July \${FIRST[each.week] + each.day}\`;

const PLACES: {id: string; name: string; detail: string; line: string}[] = [
  {id: 'wine', name: 'Golden Hour', detail: 'Wine bar with a roof, 0.8 mi', line: 'Drinks on the roof at Golden Hour,'},
  {id: 'coffee', name: 'Lantern Coffee', detail: 'Open late, 0.4 mi', line: 'Coffee at Lantern,'},
  {id: 'pins', name: 'Pin & Palm', detail: 'Tiny bowling, 1.2 mi', line: 'I’m terrible at bowling. Pin & Palm,'},
];

const PLACE_ART: Record<string, ReactNode> = {
  wine: (
    <>
      <circle cx="40" cy="18" r="9" fill="#FFC85C" />
      <path d="M15 16H33C34 30 30 35 24 35S14 30 15 16Z" fill="#FFFFFF" />
      <path d="M15.5 23H32.500C32 32 29 34 24 34S16 32 15.5 23Z" fill="#B3264F" />
      <path d="M24 35V46M17 47H31" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  coffee: (
    <>
      <path d="M13 24H37V34C37 41 32 45 25 45S13 41 13 34Z" fill="#FFFFFF" />
      <path d="M37 27H41A5 5 0 0 1 41 37H36.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
      <path d="M20 18Q17 14 20 10M28 18Q25 14 28 10" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  pins: (
    <>
      <path d="M31 10C35 10 36 14 35 18C34 22 38 26 38 34C38 41 36 46 31 46S24 41 24 34C24 26 28 22 27 18C26 14 27 10 31 10Z" fill="#FFFFFF" />
      <path d="M27.5 18.500H34.500M27 22H35" stroke="#E2453A" strokeWidth="2.5" />
      <circle cx="19" cy="37" r="9" fill="#1F2B5C" />
      <path d="M17 33.500h.1M21 33h.1M19.5 37h.1" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};
const PLACE_COLOR: Record<string, string> = {wine: '#4B3A86', coffee: '#C1703A', pins: '#3E9A8C'};

// ============= UNDO =============

interface Note {
  text: string;
  undo?: () => void;
}

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const u = stylex.create({
  region: {
    position: 'absolute',
    insetInline: '12px',
    bottom: 'calc(100% + 10px)',
    pointerEvents: 'none',
  },
  note: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    pointerEvents: 'auto',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  text: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  action: {
    minWidth: '44px',
    height: '44px',
    paddingInline: '12px',
    borderWidth: 0,
    borderRadius: '14px',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'currentColor',
    outlineOffset: '-4px',
  },
});

/** The one place a change is announced, and the way back from it. */
function UndoNote({note, onClose}: {note: Note | null; onClose: () => void}) {
  return (
    <div role="status" {...stylex.props(u.region)}>
      {note && (
        <div key={note.text} {...stylex.props(u.note)}>
          <span {...stylex.props(u.text)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(u.action)}>
              Undo
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={onClose} {...stylex.props(u.action)}>
            <Icon icon={XIcon} size="sm" color="inherit" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============= FACES =============

function Faces() {
  return (
    <svg viewBox="0 0 74 44" width="74" height="44" role="img" aria-label="You and Jordan">
      <defs>
        <clipPath id="venn-you"><circle cx="22" cy="22" r="20" /></clipPath>
        <clipPath id="venn-jordan"><circle cx="52" cy="22" r="20" /></clipPath>
      </defs>
      <g clipPath="url(#venn-you)">
        <rect width="44" height="44" fill="var(--you)" />
        <path d="M4 50C4 36 12 32 22 32S40 36 40 50Z" fill="#FFF3E6" />
        <path d="M17 26H27V35Q22 39 17 35Z" fill="#C98A62" />
        <circle cx="22" cy="19" r="9" fill="#DBA077" />
        <path d="M12 20C10 8 18 5 24 7C32 6 34 14 32 19C30 14 26 13 22 13C17 13 14 14 12 20Z" fill="#2A1A18" />
        <path d="M19 23Q22 25.5 25 23" fill="none" stroke="#7E4A2F" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <circle cx="52" cy="22" r="22" fill="var(--canvas)" />
      <g clipPath="url(#venn-jordan)">
        <rect x="30" width="44" height="44" fill="var(--them)" />
        <path d="M40 12C40 4 64 4 64 14C66 24 66 32 64 36H40C38 30 38 20 40 12Z" fill="#6E3B1E" />
        <path d="M34 50C34 37 42 33 52 33S70 37 70 50Z" fill="#FFD35C" />
        <path d="M47 26H57V35Q52 39 47 35Z" fill="#7A4A30" />
        <circle cx="52" cy="19" r="9" fill="#96603F" />
        <path d="M43 18C43 9 50 8 53 10C58 8 62 13 61 18C57 17 54 15 52 13C50 16 46 18 43 18Z" fill="#6E3B1E" />
        <path d="M49 23Q52 25.5 55 23" fill="none" stroke="#55301C" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// ============= GRID =============

const ROW = 44;

function Grid({
  week,
  yours,
  picked,
  asked,
  onPaint,
  onPick,
}: {
  week: Week;
  yours: number[][];
  picked?: Opening;
  asked: Opening | null;
  onPaint: (day: number, hour: number, isFree: boolean) => void;
  onPick: (opening: Opening) => void;
}) {
  const brush = useRef<{isFree: boolean; last: string} | null>(null);
  const [focus, setFocus] = useState<[number, number]>([3, 7]);
  const grid = useRef<HTMLDivElement>(null);
  const openings = openingsIn(week, yours);

  const paint = (event: PointerEvent) => {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-cell]');
    if (!hit || !brush.current || hit.dataset.cell === brush.current.last) return;
    brush.current.last = hit.dataset.cell!;
    const [day, hour] = hit.dataset.cell!.split('-').map(Number);
    onPaint(day, hour, brush.current.isFree);
  };
  /** A tap on an opening picks it. Only a tap on the picked one starts erasing. */
  const press = (event: PointerEvent, day: number, hour: number, isFree: boolean) => {
    const opening = openings.find(each => each.day === day && hour >= each.from && hour < each.to);
    if (opening && (picked === undefined || idOf(opening) !== idOf(picked))) {
      onPick(opening);
      return;
    }
    brush.current = {isFree: !isFree, last: ''};
    paint(event);
  };
  const key = (event: KeyboardEvent) => {
    const [day, hour] = focus;
    const to = {
      ArrowLeft: [day - 1, hour],
      ArrowRight: [day + 1, hour],
      ArrowUp: [day, hour - 1],
      ArrowDown: [day, hour + 1],
    }[event.key];
    if (!to || !DAYS[to[0]] || !HOURS.includes(to[1])) return;
    event.preventDefault();
    setFocus([to[0], to[1]]);
    grid.current?.querySelector<HTMLElement>(\`[data-cell="\${to[0]}-\${to[1]}"]\`)?.focus();
  };
  const place = (from: number, to: number) => ({top: (from - 5) * ROW + 2, height: (to - from) * ROW - 4});

  return (
    <div
      ref={grid}
      role="group"
      aria-label="Your free evenings"
      onKeyDown={key}
      onPointerMove={event => {
        if (event.buttons > 0) paint(event);
      }}
      onPointerUp={() => {
        brush.current = null;
      }}
      {...stylex.props(s.grid)}>
      <div aria-hidden="true" {...stylex.props(s.hours)}>
        {HOURS.map(hour => (
          <span key={hour} {...stylex.props(s.hour)}>
            {hour}
          </span>
        ))}
      </div>
      {DAYS.map((name, day) => {
        const isEvening = asked?.week === week && asked.day === day;
        return (
          <div key={name} {...stylex.props(s.day)}>
            <span aria-hidden="true" {...stylex.props(s.dayName)}>
              {name.slice(0, 3)}
              <span {...stylex.props(s.date, shell.num)}>{FIRST[week] + day}</span>
            </span>
            <div {...stylex.props(s.column)}>
              {HOURS.map(hour => {
                const isFree = yours[day].includes(hour);
                const isTheirs = JORDAN[week][day].includes(hour);
                return (
                  <button
                    key={hour}
                    type="button"
                    data-cell={\`\${day}-\${hour}\`}
                    tabIndex={focus[0] === day && focus[1] === hour ? 0 : -1}
                    aria-pressed={isFree}
                    aria-label={\`\${name} \${hour} PM\${isTheirs ? ', Jordan is free' : ''}\`}
                    onFocus={() => setFocus([day, hour])}
                    onPointerDown={event => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                        event.currentTarget.releasePointerCapture(event.pointerId);
                      }
                      press(event, day, hour, isFree);
                    }}
                    onClick={event => {
                      if (event.detail === 0) onPaint(day, hour, !isFree);
                    }}
                    {...stylex.props(shell.tap, s.cell)}
                  />
                );
              })}
              {runsOf(JORDAN[week][day]).map(([from, to]) => (
                <span key={\`j\${from}\`} aria-hidden="true" {...stylex.props(s.run, s.theirs)} style={place(from, to)} />
              ))}
              {runsOf(yours[day]).map(([from, to]) => (
                <span key={\`y\${from}\`} aria-hidden="true" {...stylex.props(s.run, s.yours)} style={place(from, to)} />
              ))}
              {openings
                .filter(each => each.day === day)
                .map(each => (
                  <span
                    key={\`b\${each.from}\`}
                    aria-hidden="true"
                    {...stylex.props(s.run, s.both, picked !== undefined && idOf(picked) === idOf(each) && s.bothPicked)}
                    style={place(each.from, each.to)}>
                    <svg viewBox="0 0 24 24" width="20" height="20">
                      <path
                        d="M12 20.500C5 15.5 3 12 3 8.700A4.8 4.8 0 0 1 12 6.300A4.8 4.8 0 0 1 21 8.700C21 12 19 15.5 12 20.500Z"
                        fill={isEvening ? '#FFFFFF' : 'none'}
                        stroke="#FFFFFF"
                        strokeWidth="2.2"
                      />
                    </svg>
                  </span>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFBFC, #15121C)',
  '--color-background-body': 'light-dark(#F4ECF1, #0B0910)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211C2C)',
  '--color-text-primary': 'light-dark(#251A33, #F5F0FA)',
  '--color-text-secondary': 'light-dark(#6A5C79, #B5AAC4)',
  '--color-accent': 'light-dark(#5B2BC4, #C6ABFF)',
  '--color-text-accent': 'light-dark(#5B2BC4, #C6ABFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #23104F)',
  '--color-border': 'light-dark(#EEE2EC, #322A3F)',
  '--color-neutral': 'light-dark(#F3E9F1, #2C2539)',
  '--track': 'light-dark(#F3E9F1, #0D0A13)',
  '--lift': 'light-dark(#FFFFFF, #3A3149)',
  '--slot': 'light-dark(#F7EFF5, #1E1928)',
  '--you': 'light-dark(#FF7A66, #F0705D)',
  '--them': 'light-dark(#5C95F5, #5288E6)',
  '--both': 'light-dark(#5B2BC4, #7A48E8)',
} as CSSProperties;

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
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '12px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  dock: {
    position: 'relative',
    zIndex: 2,
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  segs: {
    height: '50px',
    padding: '4px',
    borderRadius: '16px',
    backgroundColor: 'var(--track)',
    '--color-background-surface': 'var(--lift)',
  },
  seg: {height: '42px', minWidth: '44px', paddingInline: '4px', borderRadius: '12px', fontSize: '15px'},
  tap: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
  },
  sheet: {maxWidth: '430px'},
  sheetBody: {
    color: 'var(--color-text-primary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const pop = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.7)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  week: {marginBlock: '16px 10px'},
  grid: {
    display: 'grid',
    gridTemplateColumns: '18px repeat(7, 1fr)',
    columnGap: '5px',
    marginInlineStart: '-4px',
    touchAction: 'pan-y',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  hours: {paddingBlockStart: '46px'},
  hour: {
    display: 'grid',
    placeItems: 'center',
    height: '44px',
    fontSize: '13px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  day: {minWidth: 0},
  dayName: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    height: '46px',
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  date: {fontSize: '16px', lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-primary)'},
  column: {position: 'relative', height: '264px'},
  cell: {
    display: 'block',
    width: '100%',
    height: '42px',
    marginBlockEnd: '2px',
    borderRadius: '9px',
    backgroundColor: 'var(--slot)',
    touchAction: 'none',
  },
  run: {
    position: 'absolute',
    pointerEvents: 'none',
    borderRadius: '13px',
    transitionProperty: 'top, height',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  yours: {insetInlineStart: '2px', insetInlineEnd: '36%', backgroundColor: 'var(--you)'},
  theirs: {insetInlineStart: '36%', insetInlineEnd: '2px', backgroundColor: 'var(--them)'},
  both: {
    insetInline: '2px',
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'var(--both)',
    animationName: {default: pop, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  bothPicked: {boxShadow: '0 0 0 2.5px var(--canvas), 0 0 0 5px var(--both)'},
  legend: {display: 'flex', gap: '18px', marginBlock: '8px 0', fontSize: '14px', lineHeight: '20px'},
  tag: {display: 'inline-flex', alignItems: 'center', gap: '7px'},
  chip: {width: '14px', height: '14px', borderRadius: '5px'},
  opening: {
    display: 'grid',
    gridTemplateColumns: '1fr 28px',
    alignItems: 'center',
    width: '100%',
    minHeight: '62px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  radio: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    boxShadow: 'inset 0 0 0 2px var(--color-text-secondary)',
    color: 'var(--color-on-accent)',
  },
  radioOn: {boxShadow: 'none', backgroundColor: 'var(--color-accent)'},
  places: {display: 'grid', gap: '10px'},
  place: {
    display: 'grid',
    gridTemplateColumns: '56px 1fr 28px',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    padding: '8px',
    paddingInlineEnd: '14px',
    borderRadius: '20px',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  placeOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    margin: 0,
    paddingInline: '16px',
    paddingBlock: '11px',
    borderRadius: '20px',
    borderEndEndRadius: '6px',
    backgroundColor: 'var(--both)',
    color: '#FFFFFF',
    fontSize: '16px',
    lineHeight: '22px',
  },
});

// ============= PAGE =============

export default function MobileMutualWindowFinder() {
  const [week, setWeek] = useState<Week>('this');
  const [yours, setYours] = useState(YOURS);
  const [pickedId, setPickedId] = useState('this-4-6');
  const [placeId, setPlaceId] = useState('wine');
  const [asked, setAsked] = useState<Opening | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  const openings = openingsIn(week, yours[week]);
  const picked = openings.find(each => idOf(each) === pickedId) ?? openings[0];
  const place = PLACES.find(each => each.id === placeId)!;
  const isAsked = asked !== null && picked !== undefined && idOf(asked) === idOf(picked);
  const evenings = new Set(openings.map(each => each.day)).size;

  const paint = (day: number, hour: number, isFree: boolean) => {
    const others = yours[week][day].filter(each => each !== hour);
    const after = yours[week].map((hours, i) => (i !== day ? hours : isFree ? [...others, hour] : others));
    setYours({...yours, [week]: after});
    const opened = openingsIn(week, after).find(each => each.day === day && hour >= each.from && hour < each.to);
    if (isFree && opened) setPickedId(idOf(opened));
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 34 24" width="34" height="24" aria-hidden="true">
              <circle cx="12" cy="12" r="11" fill="var(--you)" />
              <circle cx="22" cy="12" r="11" fill="var(--them)" />
              <path d="M17 2.200A11 11 0 0 1 17 21.800A11 11 0 0 1 17 2.200Z" fill="var(--both)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Venn</span>
            <Faces />
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {asked
                ? \`You asked for \${DAYS[asked.day]} at \${asked.from}\`
                : evenings === 0
                  ? 'No evenings line up yet'
                  : \`\${evenings} \${evenings === 1 ? 'evening' : 'evenings'} in common\`}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {asked ? 'Jordan usually answers within the hour.' : 'Drag down a day to paint when you’re free.'}
            </p>
          </div>

          <SegmentedControl
            label="Week"
            size="lg"
            layout="fill"
            value={week}
            onChange={value => setWeek(value as Week)}
            xstyle={[shell.segs, s.week]}>
            <SegmentedControlItem value="this" label="This week" xstyle={shell.seg} />
            <SegmentedControlItem value="next" label="Next week" xstyle={shell.seg} />
          </SegmentedControl>

          <Grid
            week={week}
            yours={yours[week]}
            picked={picked}
            asked={asked}
            onPaint={paint}
            onPick={opening => setPickedId(idOf(opening))}
          />
          <div aria-hidden="true" {...stylex.props(s.legend)}>
            {[
              ['You', 'var(--you)'],
              ['Jordan', 'var(--them)'],
              ['Both', 'var(--both)'],
            ].map(([name, color]) => (
              <span key={name} {...stylex.props(s.tag)}>
                <span {...stylex.props(s.chip)} style={{backgroundColor: color}} />
                {name}
              </span>
            ))}
          </div>

          <div role="radiogroup" aria-label="Evenings you are both free" style={{marginTop: 14}}>
            {openings.map(each => {
              const isOn = picked !== undefined && idOf(each) === idOf(picked);
              return (
                <button
                  key={idOf(each)}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => setPickedId(idOf(each))}
                  {...stylex.props(shell.tap, s.opening)}>
                  <span>
                    <span {...stylex.props(shell.strong, shell.clip)}>
                      {DAYS[each.day]}, {each.from} to {each.to} PM
                    </span>
                    <span {...stylex.props(shell.note)}>
                      {asked && idOf(asked) === idOf(each) ? \`Asked, \${place.name}\` : dateOf(each)}
                    </span>
                  </span>
                  <span {...stylex.props(s.radio, isOn && s.radioOn)}>
                    {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                  </span>
                </button>
              );
            })}
          </div>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          <Button
            label={
              picked === undefined
                ? 'Paint an evening first'
                : isAsked
                  ? 'Take it back'
                  : \`Ask for \${DAYS[picked.day]} at \${picked.from}\`
            }
            variant={isAsked ? 'secondary' : 'primary'}
            width="100%"
            isDisabled={picked === undefined}
            xstyle={shell.cta}
            onClick={() => {
              if (!isAsked) {
                setIsAsking(true);
                return;
              }
              const before = asked;
              setAsked(null);
              setNote({text: 'Taken back. Jordan won’t see it.', undo: () => setAsked(before)});
            }}
          />
        </footer>
      </div>

      <BottomSheet
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        label="Ask Jordan"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {picked && (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                Where to on {DAYS[picked.day]}?
              </Heading>
              <p {...stylex.props(shell.note)}>
                {dateOf(picked)}, {picked.from} to {picked.to} PM
              </p>
            </div>
            <div role="radiogroup" aria-label="Place" {...stylex.props(s.places)}>
              {PLACES.map(each => {
                const isOn = each.id === placeId;
                return (
                  <button
                    key={each.id}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => setPlaceId(each.id)}
                    {...stylex.props(shell.tap, s.place, isOn && s.placeOn)}>
                    <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
                      <rect width="56" height="56" rx="14" fill={PLACE_COLOR[each.id]} />
                      {PLACE_ART[each.id]}
                    </svg>
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(shell.strong, shell.clip)}>{each.name}</span>
                      <span {...stylex.props(shell.note, shell.clip)}>{each.detail}</span>
                    </span>
                    <span {...stylex.props(s.radio, isOn && s.radioOn)}>
                      {isOn && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p {...stylex.props(s.bubble)}>
              {place.line} {DAYS[picked.day]} at {picked.from}?
            </p>
            <Button
              label="Send"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                const before = asked;
                setAsked(picked);
                setIsAsking(false);
                setNote({text: 'Sent to Jordan.', undo: () => setAsked(before)});
              }}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};