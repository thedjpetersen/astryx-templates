var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pinbay, Parking Spot Memory: where you left the car, and the way back to it.
 *
 * Frame: with a spot saved, the garage cut open with your level pulled out | the
 * walk back as landmarks | a dock to say you found it. With none saved, the same
 * garage asks for a level, then a row and space, then landmarks.
 *
 * One saved spot drives everything. Its level is the slab that slides out, its row
 * and number are painted on the floor, and its landmarks are the walk back, last
 * one first. Finding the car files the spot under the places you have parked, and
 * picking one of those starts a new spot there.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, one garage teal, and one paint color per level, always
 * next to the level’s name.
 *
 * Fixture policy: fixed on Saturday, 4:40 PM, with hand-written places.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, HistoryIcon, PencilIcon} from 'lucide-react';

// ============= DATA =============

type Cue = 'lift' | 'pillar' | 'mural' | 'ramp' | 'stairs' | 'bins' | 'ticket' | 'exit';

const LEVELS = [
  {id: 1, name: 'Level 1', paint: 'Yellow'},
  {id: 2, name: 'Level 2', paint: 'Green'},
  {id: 3, name: 'Level 3', paint: 'Blue'},
  {id: 4, name: 'Level 4', paint: 'Orange'},
  {id: 5, name: 'Roof', paint: 'Purple'},
];

const ROWS = ['A', 'B', 'C'];
const SPACES = 7;

const CUES: Record<Cue, {name: string; walk: string}> = {
  ticket: {name: 'Ticket machine', walk: 'Start at the ticket machine by the shops'},
  lift: {name: 'Elevator', walk: 'Take the elevator'},
  stairs: {name: 'Stairs', walk: 'Take the stairs'},
  mural: {name: 'Whale mural', walk: 'Turn left at the whale mural'},
  pillar: {name: 'Striped pillar', walk: 'Pass the striped pillar'},
  ramp: {name: 'Ramp', walk: 'Cross in front of the ramp'},
  bins: {name: 'Recycling bins', walk: 'Go past the recycling bins'},
  exit: {name: 'Exit sign', walk: 'Look for the exit sign'},
};

interface Spot {
  place: string;
  level: number;
  row: string;
  space: number;
  /** In the order you walked past them, from the car. */
  cues: Cue[];
  when: string;
  ago: string;
}

const SAVED: Spot = {
  place: 'Northgate Garage',
  level: 3,
  row: 'B',
  space: 4,
  cues: ['pillar', 'mural', 'lift', 'ticket'],
  when: 'Today',
  ago: '1 hr 20 min ago',
};

type Past = Pick<Spot, 'place' | 'when' | 'level' | 'row' | 'space'>;

const PLACES: Past[] = [
  {place: 'Northgate Garage', when: 'July 25', level: 2, row: 'A', space: 6},
  {place: 'Harbor Hospital', when: 'July 19', level: 5, row: 'C', space: 2},
  {place: 'Airport, Lot East', when: 'July 3 to 9', level: 4, row: 'B', space: 1},
  {place: 'Northgate Garage', when: 'June 28', level: 3, row: 'C', space: 5},
];

function levelName(id: number): string {
  return LEVELS.find(each => each.id === id)!.name;
}

function spotName({level, row, space}: Pick<Spot, 'level' | 'row' | 'space'>): string {
  return \`\${levelName(level)}, \${row}\${space}\`;
}

// ============= GARAGE =============

/** One slab in the drawing. The corner nearest you is at the bottom. */
const SLAB = 'M160 -52L306 12L166 80L20 14Z';
const DEEP = 13;

/** A place on the slab: \`across\` 0 to 1 along the long edge, \`back\` 0 to 1 away from it. */
function onSlab(across: number, back: number): [number, number] {
  const ax = 20 + (166 - 20) * across;
  const ay = 14 + (80 - 14) * across;
  return [ax + 140 * back, ay - 67 * back];
}

function quad(a: number, b: number, c: number, d: number): string {
  const points = [onSlab(a, c), onSlab(b, c), onSlab(b, d), onSlab(a, d)];
  return \`M\${points.map(point => point.map(n => n.toFixed(1)).join(' ')).join('L')}Z\`;
}

const ROW_BACK = [
  [0.06, 0.28],
  [0.42, 0.64],
  [0.74, 0.96],
];

/** Corners of the car in floor units: across the space, along it, and up. */
function solid(...corners: [number, number, number][]): string {
  const points = corners.map(
    ([a, b, up]) =>
      \`\${(a * 0.911 + b * 0.902).toFixed(1)} \${(a * 0.412 - b * 0.432 - up).toFixed(1)}\`,
  );
  return \`M\${points.join('L')}Z\`;
}

function Car() {
  return (
    <g strokeLinejoin="round" strokeWidth="1.500">
      <path
        d={solid([-9, -20, 0], [11, -20, 0], [11, 19, 0], [-9, 19, 0])}
        fill="#000000"
        opacity="0.22"
      />
      <path
        d={solid([9, -18, 2], [9, 18, 2], [9, 18, 10], [9, -18, 10])}
        fill="var(--car-dark)"
        stroke="var(--car-dark)"
      />
      <path
        d={solid([-9, -18, 2], [9, -18, 2], [9, -18, 10], [-9, -18, 10])}
        fill="var(--car-shade)"
        stroke="var(--car-shade)"
      />
      <path
        d={solid([-9, -18, 10], [9, -18, 10], [9, 18, 10], [-9, 18, 10])}
        fill="var(--car)"
        stroke="var(--car)"
      />
      <path d={solid([9, -14, 10], [9, 9, 10], [7, 5, 18], [7, -10, 18])} fill="var(--car-glass)" />
      <path
        d={solid([-9, -14, 10], [9, -14, 10], [7, -10, 18], [-7, -10, 18])}
        fill="var(--car-glass)"
      />
      <path
        d={solid([-7, -10, 18], [7, -10, 18], [7, 5, 18], [-7, 5, 18])}
        fill="var(--car)"
        stroke="var(--car)"
      />
      <path
        d={solid([-8, -18.5, 7.5], [-4, -18.5, 7.5], [-4, -18.5, 5], [-8, -18.5, 5])}
        fill="#FFD9D3"
      />
      <path
        d={solid([4, -18.5, 7.5], [8, -18.5, 7.5], [8, -18.5, 5], [4, -18.5, 5])}
        fill="#FFD9D3"
      />
      {[-11, 11].map(along => (
        <ellipse
          key={along}
          cx={9 * 0.911 + along * 0.902}
          cy={9 * 0.412 - along * 0.432 - 3}
          rx="3.200"
          ry="4"
          fill="#1B2327"
        />
      ))}
    </g>
  );
}

function Garage({
  level,
  row,
  space,
  hasCar,
  onLevel,
}: {
  level: number | null;
  row: string | null;
  space: number | null;
  hasCar: boolean;
  onLevel?: (level: number) => void;
}) {
  return (
    <svg viewBox="0 4 350 382" aria-hidden="true" {...stylex.props(s.garage)}>
      <path d="M160 226L342 306L166 388L-16 308Z" fill="var(--ground)" />
      {LEVELS.map(({id}) => {
        const isOn = level === id;
        // Levels above the open one lift, so its floor can be seen.
        const lift = level !== null && id > level ? -62 : 0;
        const y = 280 - (id - 1) * 40 + lift;
        const rowAt = row ? ROWS.indexOf(row) : -1;
        const [from, to] = rowAt >= 0 ? ROW_BACK[rowAt] : [0, 0];
        const carAt =
          space !== null && rowAt >= 0
            ? onSlab(0.06 + ((space - 0.5) / SPACES) * 0.88, (from + to) / 2)
            : [0, 0];
        return (
          <g
            key={id}
            onClick={() => onLevel?.(id)}
            {...stylex.props(s.slab, onLevel && s.slabTap)}
            style={{transform: \`translate(\${isOn ? 18 : 0}px, \${y}px)\`}}>
            <path
              d={\`M20 14L166 80L306 12V\${12 + DEEP}L166 \${80 + DEEP}L20 \${14 + DEEP}Z\`}
              fill={isOn ? \`var(--level-\${id}-dark)\` : 'var(--slab-edge)'}
            />
            <path d={SLAB} fill={isOn ? \`var(--level-\${id})\` : 'var(--slab)'} />
            {isOn && (
              <>
                {ROWS.map((name, r) => {
                  const [low, high] = ROW_BACK[r];
                  return (
                    <g key={name}>
                      {row === name && space !== null && (
                        <path
                          d={quad(
                            0.06 + ((space - 1) / SPACES) * 0.88,
                            0.06 + (space / SPACES) * 0.88,
                            low,
                            high,
                          )}
                          fill="#FFFFFF"
                          opacity="0.5"
                        />
                      )}
                      <g stroke="#FFFFFF" strokeWidth="1.600" strokeLinecap="round" opacity="0.85">
                        {Array.from({length: SPACES + 1}, (_, i) => {
                          const at = 0.06 + (i / SPACES) * 0.88;
                          const [ax, ay] = onSlab(at, low);
                          const [bx, by] = onSlab(at, high);
                          return <path key={i} d={\`M\${ax} \${ay}L\${bx} \${by}\`} />;
                        })}
                      </g>
                    </g>
                  );
                })}
                {hasCar && space !== null && rowAt >= 0 && (
                  <g
                    transform={\`translate(\${carAt[0]} \${carAt[1] + 1}) scale(0.92)\`}
                    {...stylex.props(s.carIn)}>
                    <Car />
                  </g>
                )}
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ============= LANDMARKS =============

/** A small picture of each thing you might walk past. */
function CueArt({cue}: {cue: Cue}) {
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" {...stylex.props(s.cueArt)}>
      <rect width="56" height="56" fill="var(--cue-wall)" />
      <rect y="44" width="56" height="12" fill="var(--cue-floor)" />
      {cue === 'lift' && (
        <>
          <rect x="13" y="12" width="30" height="33" rx="2" fill="var(--cue-ink)" />
          <rect x="16" y="15" width="11" height="30" fill="var(--cue-pale)" />
          <rect x="29" y="15" width="11" height="30" fill="var(--cue-pale)" />
          <path d="M28 4l4 5h-8Z" fill="var(--cue-hot)" />
          <circle cx="48" cy="29" r="2.500" fill="var(--cue-hot)" />
        </>
      )}
      {cue === 'pillar' && (
        <>
          <rect x="19" y="0" width="18" height="46" fill="var(--cue-pale)" />
          <path
            d="M19 14L37 4V12L19 22ZM19 30L37 20V28L19 38ZM19 46L37 36V44L34 46Z"
            fill="var(--cue-hot)"
          />
        </>
      )}
      {cue === 'mural' && (
        <>
          <rect x="4" y="8" width="48" height="30" rx="2" fill="var(--cue-sea)" />
          <path
            d="M10 24C10 15 21 13 30 16C37 18 40 23 44 21C44 17 42 15 41 13C45 13 46 15 47 17C49 15 50 14 52 14V24C48 31 38 33 28 32C17 32 10 31 10 24Z"
            fill="var(--cue-ink)"
          />
          <circle cx="17" cy="23" r="1.500" fill="var(--cue-pale)" />
          <path
            d="M18 13V9M18 9l-3-2M18 9l3-2"
            stroke="var(--cue-pale)"
            strokeWidth="1.800"
            strokeLinecap="round"
          />
        </>
      )}
      {cue === 'ramp' && (
        <>
          <path d="M0 46L56 18V46Z" fill="var(--cue-ink)" />
          <path
            d="M14 34L24 29M30 26L40 21"
            stroke="var(--cue-hot)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
      {cue === 'stairs' && (
        <path
          d="M6 46V38H16V30H26V22H36V14H50V46Z"
          fill="var(--cue-ink)"
          stroke="var(--cue-pale)"
          strokeWidth="1.500"
        />
      )}
      {cue === 'bins' && (
        <>
          <path d="M7 20H25L23 46H9ZM6 15H26V19H6Z" fill="var(--cue-sea)" />
          <path d="M31 20H49L47 46H33ZM30 15H50V19H30Z" fill="var(--cue-hot)" />
        </>
      )}
      {cue === 'ticket' && (
        <>
          <rect x="17" y="8" width="22" height="38" rx="4" fill="var(--cue-hot)" />
          <rect x="21" y="13" width="14" height="9" rx="1.500" fill="var(--cue-ink)" />
          <rect x="21" y="29" width="14" height="3" rx="1.500" fill="var(--cue-ink)" />
          <path d="M23 31V39H33V31Z" fill="var(--cue-pale)" />
        </>
      )}
      {cue === 'exit' && (
        <>
          <rect x="7" y="14" width="42" height="20" rx="3" fill="var(--cue-go)" />
          <path d="M28 5V14" stroke="var(--cue-ink)" strokeWidth="2" />
          <path
            d="M16 24H38M31 18L38 24L31 30"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.500"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0F1618)',
  '--color-background-body': 'light-dark(#E4EBEC, #070B0C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #192225)',
  '--color-accent': 'light-dark(#0B5C66, #7FD6DE)',
  '--color-text-accent': 'light-dark(#0B5C66, #7FD6DE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06272B)',
  '--color-accent-muted': 'light-dark(#DFF0F1, #1A363A)',
  '--toast-text': 'light-dark(#FFFFFF, #10181A)',
  '--hero': 'light-dark(#EDF3F4, #151E21)',
  '--ground': 'light-dark(#DDE6E8, #1B2629)',
  '--slab': 'light-dark(#FFFFFF, #344145)',
  '--slab-edge': 'light-dark(#C3D0D3, #232D30)',
  '--level-1': 'light-dark(#F2B632, #D9A029)',
  '--level-1-dark': 'light-dark(#C48D12, #9C7012)',
  '--level-2': 'light-dark(#3FA76B, #38935E)',
  '--level-2-dark': 'light-dark(#2B7C4D, #226540)',
  '--level-3': 'light-dark(#3B82D6, #3A78C2)',
  '--level-3-dark': 'light-dark(#275FA3, #275488)',
  '--level-4': 'light-dark(#EC7A3C, #D46C32)',
  '--level-4-dark': 'light-dark(#BC5520, #96471D)',
  '--level-5': 'light-dark(#8D63D2, #8560C4)',
  '--level-5-dark': 'light-dark(#6942A8, #5D408E)',
  '--car': '#FF5B4A',
  '--car-dark': '#D8412F',
  '--car-shade': '#AF2C1D',
  '--car-glass': '#26343A',
  '--cue-wall': 'light-dark(#D5E3E5, #2A393D)',
  '--cue-floor': 'light-dark(#B4C8CB, #1D292C)',
  '--cue-ink': 'light-dark(#28454C, #0E1719)',
  '--cue-pale': 'light-dark(#F7FBFB, #C6D6D9)',
  '--cue-hot': 'light-dark(#F2A71E, #E9A62B)',
  '--cue-sea': 'light-dark(#6CB7CF, #4A8FA6)',
  '--cue-go': 'light-dark(#1F9254, #248F55)',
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
  bar: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'env(safe-area-inset-top)',
  },
  scroll: {
    position: 'relative',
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
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(16px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  body: {margin: 0, fontSize: '15px', lineHeight: '22px', textWrap: 'pretty'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

// ============= TOAST =============

const toastStyles = stylex.create({
  dock: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 5,
    display: 'flex',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '52px',
    maxWidth: '100%',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--toast-text)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    pointerEvents: 'auto',
    animationName: stylex.keyframes({from: {transform: 'translateY(16px)', opacity: 0}}),
    animationDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  text: {paddingBlock: '8px', paddingInlineEnd: '10px'},
  action: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    outlineColor: 'var(--toast-text)',
  },
});

interface ToastMessage {
  id: number;
  text: string;
  undo?: () => void;
}

function Toast({
  message,
  bottom,
  onClose,
}: {
  message: ToastMessage | null;
  bottom: number;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
    // One timer per message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message?.id]);
  return (
    <div role="status" {...stylex.props(toastStyles.dock)} style={{insetBlockEnd: bottom}}>
      {message && (
        <div key={message.id} {...stylex.props(toastStyles.toast)}>
          <span {...stylex.props(toastStyles.text)}>{message.text}</span>
          {message.undo && (
            <button
              type="button"
              onClick={() => {
                message.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, toastStyles.action)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const s = stylex.create({
  hero: {
    position: 'relative',
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlockEnd: '8px',
    backgroundColor: 'var(--hero)',
  },
  spotName: {
    margin: 0,
    fontSize: '32px',
    lineHeight: '38px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
  },
  garage: {
    display: 'block',
    width: '100%',
    maxWidth: '350px',
    marginInline: 'auto',
    overflow: 'visible',
  },
  slab: {
    transitionProperty: 'transform',
    transitionDuration: {default: '480ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  slabTap: {cursor: 'pointer'},

  carIn: {
    animationName: stylex.keyframes({from: {opacity: 0}}),
    animationDuration: {default: '300ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  picker: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '1fr 116px',
    alignItems: 'end',
  },
  rail: {display: 'flex', flexDirection: 'column-reverse', gap: '6px', paddingBlockEnd: '18px'},
  rung: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    height: '46px',
    paddingInline: '12px',
    borderRadius: '16px',
    backgroundColor: 'var(--canvas)',
    fontSize: '15px',
    fontWeight: 600,
  },
  rungOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  paint: {width: '14px', height: '14px', borderRadius: '5px', flexShrink: 0},
  section: {marginBlockStart: '24px'},
  steps: {margin: 0, marginBlockStart: '10px', padding: 0, listStyleType: 'none'},
  step: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '76px',
    borderRadius: '18px',
  },
  thread: {
    position: 'absolute',
    insetInlineStart: '27px',
    insetBlockStart: '-10px',
    width: '3px',
    height: '20px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  threadOn: {backgroundColor: 'var(--color-accent)'},
  cueArt: {
    position: 'relative',
    display: 'block',
    flexShrink: 0,
    width: '56px',
    height: '56px',
    borderRadius: '18px',
  },
  passed: {opacity: 0.45},
  tick: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '30px',
    height: '30px',
    borderRadius: '15px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-on-accent)',
  },
  tickOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)'},
  floor: {display: 'flex', flexDirection: 'column', gap: '8px', marginBlockStart: '12px'},
  floorRow: {
    display: 'grid',
    gridTemplateColumns: '22px repeat(7, 1fr)',
    alignItems: 'center',
    gap: '5px',
  },
  bay: {
    height: '48px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    borderRadius: '10px',
    backgroundColor: 'var(--hero)',
    fontVariantNumeric: 'tabular-nums',
  },
  bayOn: {color: '#FFFFFF'},
  cues: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    columnGap: '8px',
    rowGap: '14px',
    marginBlockStart: '12px',
  },
  cue: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '4px',
    borderRadius: '16px',
    fontSize: '13px',
    lineHeight: '17px',
    fontWeight: 500,
    textAlign: 'center',
  },
  order: {
    position: 'absolute',
    insetBlockStart: '-2px',
    insetInlineEnd: '6px',
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: '14px',
    fontWeight: 700,
    boxShadow: '0 0 0 3px var(--canvas)',
  },
  place: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minHeight: '66px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
});

// ============= PAGE =============

export default function MobileParkingSpotMemory() {
  const [spot, setSpot] = useState<Spot | null>(SAVED);
  const [passed, setPassed] = useState<Cue[]>([]);
  const [place, setPlace] = useState('Northgate Garage');
  const [level, setLevel] = useState<number | null>(null);
  const [row, setRow] = useState<string | null>(null);
  const [space, setSpace] = useState<number | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [places, setPlaces] = useState(PLACES);
  const [isListOpen, setIsListOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const say = (text: string, undo?: () => void) =>
    setToast(now => ({id: (now?.id ?? 0) + 1, text, undo}));
  const here = places.filter(each => each.place === place);
  const back = spot ? [...spot.cues].reverse() : [];

  const clear = (at = place) => {
    setPlace(at);
    setSpot(null);
    setLevel(null);
    setRow(null);
    setSpace(null);
    setCues([]);
    setPassed([]);
  };
  const found = () => {
    if (!spot) return;
    const before = {spot, passed, places};
    setPlaces([spot, ...places]);
    clear(spot.place);
    say('Spot cleared', () => {
      setSpot(before.spot);
      setPassed(before.passed);
      setPlaces(before.places);
    });
  };
  const edit = () => {
    if (!spot) return;
    setPlace(spot.place);
    setLevel(spot.level);
    setRow(spot.row);
    setSpace(spot.space);
    setCues(spot.cues);
    setSpot(null);
    setPassed([]);
  };
  const save = () => {
    if (level === null || row === null || space === null) return;
    setSpot({place, level, row, space, cues, when: 'Today', ago: 'just now'});
    setPassed([]);
    setToast(null);
  };
  const isReady = level !== null && row !== null && space !== null;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        {/* A new key per mode puts each one back at its top. */}
        <main key={spot ? 'find' : 'save'} {...stylex.props(shell.scroll)}>
          <div {...stylex.props(s.hero)}>
            <header {...stylex.props(shell.bar)} style={{paddingInline: 0, marginInlineEnd: -10}}>
              <svg width="26" height="32" viewBox="0 0 26 32" aria-hidden="true">
                <path
                  d="M13 1C6 1 1 6 1 13C1 21 9 25 13 31C17 25 25 21 25 13C25 6 20 1 13 1Z"
                  fill="var(--color-accent)"
                />
                <path
                  d="M10 20V7.500H14.500A4 4 0 0 1 14.500 15.500H10"
                  fill="none"
                  stroke="var(--color-on-accent)"
                  strokeWidth="3.200"
                  strokeLinejoin="round"
                />
              </svg>
              <p {...stylex.props(shell.brand, shell.grow, shell.clip)}>
                {spot ? spot.place : place}
              </p>
              {spot && (
                <IconButton
                  label="Change this spot"
                  variant="ghost"
                  icon={<Icon icon={PencilIcon} size="md" />}
                  onClick={edit}
                  xstyle={shell.round}
                />
              )}
              <IconButton
                label="Where you’ve parked"
                variant="ghost"
                icon={<Icon icon={HistoryIcon} size="md" />}
                onClick={() => setIsListOpen(true)}
                xstyle={shell.round}
              />
            </header>
            {spot ? (
              <>
                <Heading level={1} xstyle={s.spotName}>
                  {spotName(spot)}
                </Heading>
                <p {...stylex.props(shell.note)}>
                  {LEVELS.find(each => each.id === spot.level)!.paint} floor. You parked {spot.ago}.
                </p>
                <Garage level={spot.level} row={spot.row} space={spot.space} hasCar />
              </>
            ) : (
              <>
                <Heading level={1} xstyle={s.spotName}>
                  {level === null
                    ? 'Which level?'
                    : isReady
                      ? \`\${levelName(level)}, \${row}\${space}\`
                      : \`\${levelName(level)}. Which space?\`}
                </Heading>
                <div {...stylex.props(s.picker)}>
                  <Garage
                    level={level}
                    row={row}
                    space={space}
                    hasCar={isReady}
                    onLevel={setLevel}
                  />
                  <div role="group" aria-label="Level" {...stylex.props(s.rail)}>
                    {LEVELS.map(each => (
                      <button
                        key={each.id}
                        type="button"
                        aria-pressed={level === each.id}
                        onClick={() => setLevel(each.id)}
                        {...stylex.props(shell.tap, s.rung, level === each.id && s.rungOn)}>
                        <span
                          {...stylex.props(s.paint)}
                          style={{backgroundColor: \`var(--level-\${each.id})\`}}
                        />
                        {each.name}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {spot && (
            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                The way back
              </Heading>
              {back.length === 0 && (
                <p {...stylex.props(shell.body)}>
                  You didn’t save any landmarks. Tap the pencil to add some.
                </p>
              )}
              <ol {...stylex.props(s.steps)}>
                {back.map((cue, i) => {
                  const isPast = passed.includes(cue);
                  return (
                    <li key={cue} style={{position: 'relative'}}>
                      {i > 0 && (
                        <span
                          {...stylex.props(s.thread, passed.includes(back[i - 1]) && s.threadOn)}
                        />
                      )}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isPast}
                        onClick={() =>
                          setPassed(now =>
                            now.includes(cue) ? now.filter(each => each !== cue) : [...now, cue],
                          )
                        }
                        {...stylex.props(shell.tap, s.step)}>
                        <span {...stylex.props(isPast && s.passed)}>
                          <CueArt cue={cue} />
                        </span>
                        <span {...stylex.props(shell.strong, shell.grow, isPast && s.passed)}>
                          {i > 0 && cue === 'ticket' ? 'Pass the ticket machine' : CUES[cue].walk}
                          {(cue === 'lift' || cue === 'stairs') && \` to \${levelName(spot.level)}\`}
                        </span>
                        <span {...stylex.props(s.tick, isPast && s.tickOn)}>
                          {isPast && <Icon icon={CheckIcon} size="sm" />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {!spot && level === null && here.length > 0 && (
            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                Back where you were before?
              </Heading>
              {here.map((each, i) => (
                <button
                  key={\`\${each.when}-\${i}\`}
                  type="button"
                  onClick={() => {
                    setLevel(each.level);
                    setRow(each.row);
                    setSpace(each.space);
                  }}
                  {...stylex.props(shell.tap, s.place)}>
                  <span {...stylex.props(shell.strong, shell.grow)}>{spotName(each)}</span>
                  <span {...stylex.props(shell.note)}>{each.when}</span>
                </button>
              ))}
            </section>
          )}

          {!spot && level !== null && (
            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                Row and space
              </Heading>
              <div {...stylex.props(s.floor)}>
                {[...ROWS].reverse().map(name => (
                  <div
                    key={name}
                    role="group"
                    aria-label={\`Row \${name}\`}
                    {...stylex.props(s.floorRow)}>
                    <span {...stylex.props(shell.strong)}>{name}</span>
                    {Array.from({length: SPACES}, (_, i) => {
                      const isOn = row === name && space === i + 1;
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-label={\`\${name}\${i + 1}\`}
                          aria-pressed={isOn}
                          onClick={() => {
                            setRow(name);
                            setSpace(i + 1);
                          }}
                          {...stylex.props(shell.tap, s.bay, isOn && s.bayOn)}
                          style={
                            isOn ? {backgroundColor: \`var(--level-\${level}-dark)\`} : undefined
                          }>
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          )}

          {!spot && isReady && (
            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                What do you walk past?
              </Heading>
              <p {...stylex.props(shell.note)}>
                Tap them in order. We’ll turn them around for the way back.
              </p>
              <div {...stylex.props(s.cues)}>
                {(Object.keys(CUES) as Cue[]).map(cue => {
                  const at = cues.indexOf(cue);
                  return (
                    <button
                      key={cue}
                      type="button"
                      aria-pressed={at >= 0}
                      onClick={() =>
                        setCues(at >= 0 ? cues.filter(each => each !== cue) : [...cues, cue])
                      }
                      {...stylex.props(shell.tap, s.cue)}>
                      <CueArt cue={cue} />
                      {CUES[cue].name}
                      {at >= 0 && <span {...stylex.props(s.order)}>{at + 1}</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        <div {...stylex.props(shell.dock)}>
          {spot ? (
            <Button
              label="I found it"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={found}
            />
          ) : (
            <Button
              label={
                isReady ? 'Remember this spot' : level === null ? 'Pick a level' : 'Pick a space'
              }
              variant="primary"
              width="100%"
              isDisabled={!isReady}
              xstyle={shell.cta}
              onClick={save}
            />
          )}
        </div>
        <Toast message={toast} bottom={94} onClose={() => setToast(null)} />
      </div>

      <BottomSheet
        isOpen={isListOpen}
        onOpenChange={setIsListOpen}
        label="Where you’ve parked"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              Where you’ve parked
            </Heading>
            {places.map((each, i) => (
              <button
                key={\`\${each.when}-\${i}\`}
                type="button"
                aria-label={\`Park at \${each.place} again. Last time \${spotName(each)}, \${each.when}\`}
                onClick={() => {
                  setIsListOpen(false);
                  if (spot) {
                    const before = {spot, passed};
                    say(\`\${spot.place} spot cleared\`, () => {
                      setSpot(before.spot);
                      setPassed(before.passed);
                    });
                  }
                  clear(each.place);
                }}
                {...stylex.props(shell.tap, s.place)}>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.strong, shell.clip)}>{each.place}</span>
                  <span {...stylex.props(shell.note)}>{each.when}</span>
                </span>
                <span {...stylex.props(shell.strong)}>{spotName(each)}</span>
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};