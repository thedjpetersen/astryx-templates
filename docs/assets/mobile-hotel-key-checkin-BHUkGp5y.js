var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Foyer: arriving at a hotel. Pick a window, get a door, open it.
 *
 * Frame, before check-in: header | the hotel front with the free rooms lit | the
 * picked room and what is behind its window | dock.
 * Frame, after check-in: header | your door | hold to unlock | the stay.
 *
 * The hotel front is the room picker: every lit tag is a real room, on its real
 * floor. The room photograph is the same one you see when the door swings open.
 * The lock holds for eight seconds, then closes again.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one brass and one green. The building is a
 * picture: early evening in light mode, night in dark mode.
 *
 * Fixture policy: one fixed stay, July 2 to July 5. No clock is read.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, ChevronRightIcon, LockIcon, PlusIcon, ReceiptIcon, WifiIcon} from 'lucide-react';

// ============= DATA =============

const NIGHTS = 3;

/** The photos live with the site, so the path follows wherever it is served from. */
function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

type Room = {
  number: number;
  floor: string;
  bed: string;
  viewName: string;
  /** The room itself, and what a tall crop through the doorway should keep. */
  src: string;
  seen: string;
  doorway: string;
  rate: number;
  about: string;
  /** Where the window sits on the building: column and row. */
  column: number;
  row: number;
};

const ROOMS: Room[] = [
  {
    number: 1408,
    floor: '14th floor',
    bed: 'King bed',
    viewName: 'Harbor view',
    src: 'catalog/shop-hotel-suite.webp',
    seen: 'Two arched windows over the harbor at sunset, a wide bed and a brass lamp',
    doorway: '12% 50%',
    rate: 240,
    about: 'The top corner. Boats all evening, and the sun comes in around 7.',
    column: 5,
    row: 0,
  },
  {
    number: 1103,
    floor: '11th floor',
    bed: 'Queen suite',
    viewName: 'Park view',
    src: 'smb/smb-interior-design-studio.webp',
    seen: 'A sitting room with a rust sofa, a paper lamp and a tall window at dusk',
    doorway: '58% 50%',
    rate: 220,
    about: 'Has its own sitting room, with the lamp already on. Two doors from the elevator.',
    column: 1,
    row: 2,
  },
  {
    number: 905,
    floor: '9th floor',
    bed: 'King bed',
    viewName: 'Garden view',
    src: 'smb/smb-bed-and-breakfast.webp',
    seen: 'White linen bed under a wall of garden windows, flowers on the bench',
    doorway: '70% 50%',
    rate: 205,
    about: 'The quiet side. No street noise, and the garden opens at 6.',
    column: 4,
    row: 4,
  },
];

const EXTRAS = ['Feather-free pillows', 'Late checkout, 1 PM', 'Crib', 'Iron and board'];

// ============= HOTEL FRONT =============

const FRONT = {x: 62, y: 92, stepX: 39.5, stepY: 38, width: 24, height: 27};

function windowAt(column: number, row: number): [number, number] {
  return [FRONT.x + column * FRONT.stepX, FRONT.y + row * FRONT.stepY];
}

/** Rooms with somebody home: a warm window, picked once by hand. */
const HOME = new Set(['0-0', '3-0', '2-1', '6-1', '0-2', '4-2', '5-3', '1-3', '6-4', '0-4', '2-5', '3-5', '5-5']);

function Front({picked, onPick}: {picked: Room; onPick: (room: Room) => void}) {
  return (
    <div {...stylex.props(s.front)}>
      <svg viewBox="0 0 390 372" aria-hidden="true" {...stylex.props(s.fill)}>
        <defs>
          <linearGradient id="hk-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--sky-hi)" />
            <stop offset="0.62" stopColor="var(--sky-mid)" />
            <stop offset="1" stopColor="var(--sky-low)" />
          </linearGradient>
          <linearGradient id="hk-stone" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--stone-lo)" />
            <stop offset="0.14" stopColor="var(--stone)" />
            <stop offset="0.86" stopColor="var(--stone)" />
            <stop offset="1" stopColor="var(--stone-lo)" />
          </linearGradient>
          <radialGradient id="hk-halo">
            <stop offset="0" stopColor="#FFD98A" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFD98A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="390" height="372" fill="url(#hk-sky)" />
        <path d="M350 39A13 13 0 1 0 360 58A11 11 0 0 1 350 39Z" fill="#FFF4D6" />
        <path
          d="M0 250H22V214H40V262H58V372H0ZM332 372V228H350V204H372V244H390V372Z"
          fill="var(--far)"
        />

        {/* Roof line and sign */}
        <rect x="176" y="10" width="38" height="16" fill="var(--stone)" />
        <path d="M195 -4V10" stroke="var(--stone)" strokeWidth="2" />
        <path d="M128 48L148 26H242L262 48Z" fill="var(--stone)" />
        <rect x="112" y="46" width="166" height="26" fill="url(#hk-stone)" />
        <text x="195" y="65" textAnchor="middle" {...stylex.props(s.sign)}>
          THE ARDMORE
        </text>

        {/* Body */}
        <rect x="48" y="72" width="294" height="258" fill="url(#hk-stone)" />
        <rect x="42" y="70" width="306" height="7" fill="var(--trim)" />
        <rect x="44" y="318" width="302" height="6" fill="var(--trim)" />
        {Array.from({length: 8}, (_, i) => (
          <rect key={i} x={52 + i * 39.5} y="78" width="4" height="240" fill="var(--stone-lo)" opacity="0.55" />
        ))}
        {Array.from({length: 6}, (_, row) =>
          Array.from({length: 7}, (_, column) => {
            const [x, y] = windowAt(column, row);
            const isHome = HOME.has(\`\${column}-\${row}\`);
            const isFree = ROOMS.some(room => room.column === column && room.row === row);
            const isPicked = picked.column === column && picked.row === row;
            return (
              <g key={\`\${column}-\${row}\`}>
                {isPicked && <circle cx={x + 12} cy={y + 13} r="42" fill="url(#hk-halo)" />}
                <path
                  d={\`M\${x} \${y + 27}V\${y + 6}Q\${x} \${y} \${x + 6} \${y}H\${x + 18}Q\${x + 24} \${y} \${x + 24} \${y + 6}V\${y + 27}Z\`}
                  fill={isPicked ? '#FFE7AE' : isFree ? '#F2BC5B' : isHome ? 'var(--lit)' : 'var(--glass)'}
                />
                <path d={\`M\${x + 12} \${y}V\${y + 27}\`} stroke="var(--stone-lo)" strokeWidth="1.6" />
                <rect x={x - 2} y={y + 27} width="28" height="3" fill="var(--trim)" />
              </g>
            );
          }),
        )}

        {/* Street level */}
        <rect x="48" y="324" width="294" height="34" fill="var(--stone-lo)" />
        {[66, 108, 258, 300].map(x => (
          <rect key={x} x={x} y="332" width="26" height="26" rx="2" fill="#FFD27A" opacity="0.85" />
        ))}
        <rect x="172" y="330" width="46" height="28" fill="#FFE2A3" />
        <path d="M195 330V358" stroke="var(--stone-lo)" strokeWidth="2.4" />
        <path d="M150 324H240L250 336H140Z" fill="var(--awning)" />
        <path d="M140 336H250V340Q243 345 236 340T222 340T208 340T194 340T180 340T166 340T152 340L140 341Z" fill="var(--awning)" />
        <rect y="358" width="390" height="14" fill="var(--street)" />
        {[28, 362].map(x => (
          <g key={x}>
            <circle cx={x} cy="318" r="22" fill="url(#hk-halo)" opacity="0.6" />
            <path d={\`M\${x} 358V322\`} stroke="var(--street)" strokeWidth="3" />
            <circle cx={x} cy="318" r="5" fill="#FFF1C9" />
          </g>
        ))}
      </svg>
      <div role="radiogroup" aria-label="Free rooms">
        {ROOMS.map(room => {
          const [x, y] = windowAt(room.column, room.row);
          const isPicked = room.number === picked.number;
          return (
            <button
              key={room.number}
              type="button"
              role="radio"
              aria-checked={isPicked}
              aria-label={\`Room \${room.number}, \${room.floor}, \${room.viewName}\`}
              onClick={() => onPick(room)}
              {...stylex.props(shell.tap, s.spot)}
              style={{insetInlineStart: \`\${((x + 12) / 390) * 100}%\`, insetBlockStart: \`\${((y + 13) / 372) * 100}%\`}}>
              <span {...stylex.props(s.tag, isPicked && s.tagOn)}>{room.number}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============= ROOM =============

function RoomPicture({room, isDoorway = false}: {room: Room; isDoorway?: boolean}) {
  return (
    <img
      key={room.src}
      src={photo(room.src)}
      alt={room.seen}
      draggable={false}
      {...stylex.props(s.photo)}
      style={{objectPosition: isDoorway ? room.doorway : '50% 50%'}}
    />
  );
}

// ============= DOOR =============

function Door({room, isOpen, share}: {room: Room; isOpen: boolean; share: number}) {
  const light = isOpen ? '#48E08B' : share > 0 ? '#FFC94D' : '#E0533F';
  return (
    <div {...stylex.props(s.hall)}>
      <svg viewBox="0 0 390 356" aria-hidden="true" {...stylex.props(s.fill)}>
        <rect width="390" height="356" fill="var(--wall)" />
        {Array.from({length: 14}, (_, i) => (
          <rect key={i} x={i * 30} width="13" height="250" fill="var(--wall-stripe)" />
        ))}
        <rect y="240" width="390" height="92" fill="var(--panel)" />
        <rect y="236" width="390" height="6" fill="#B88A3C" />
        <rect y="326" width="390" height="30" fill="var(--carpet)" />
        {[48, 342].map(x => (
          <g key={x}>
            <path d={\`M\${x - 40} 0L\${x - 12} 92H\${x + 12}L\${x + 40} 0Z\`} fill="#FFE3A1" opacity="0.32" />
            <path d={\`M\${x - 12} 92H\${x + 12}L\${x + 34} 200H\${x - 34}Z\`} fill="#FFE3A1" opacity="0.2" />
            <rect x={x - 12} y="80" width="24" height="26" rx="4" fill="#FFF0CC" />
            <rect x={x - 4} y="104" width="8" height="12" fill="#B88A3C" />
          </g>
        ))}
        <rect x="101" y="14" width="188" height="314" fill="var(--frame)" />
      </svg>
      <div {...stylex.props(s.opening)}>
        <RoomPicture room={room} isDoorway />
        <div {...stylex.props(s.leaf, isOpen && s.leafOpen)}>
          <svg viewBox="0 0 168 304" aria-hidden="true" {...stylex.props(s.fill)}>
            <rect width="168" height="304" fill="var(--door)" />
            <rect x="0" width="4" height="304" fill="#000" opacity="0.22" />
            {[
              [20, 74, 128, 92],
              [20, 186, 128, 96],
            ].map(([x, y, width, height]) => (
              <g key={y} fill="none">
                <rect x={x} y={y} width={width} height={height} rx="3" stroke="#000" strokeOpacity="0.28" strokeWidth="3" />
                <rect x={x + 2} y={y + 3} width={width - 2} height={height - 2} rx="3" stroke="#FFF" strokeOpacity="0.14" strokeWidth="2" />
              </g>
            ))}
            <text x="84" y="50" textAnchor="middle" {...stylex.props(s.doorNumber)}>
              {room.number}
            </text>
            <circle cx="84" cy="104" r="4" fill="#D9AE5C" />
            <rect x="136" y="150" width="22" height="58" rx="6" fill="#D9AE5C" />
            <rect x="139" y="153" width="16" height="22" rx="3" fill="#1A1D1B" />
            <circle cx="147" cy="164" r="4.4" fill={light} />
            <path d="M147 190H120" stroke="#F1D08A" strokeWidth="8" strokeLinecap="round" />
            <circle cx="147" cy="190" r="7" fill="#C39543" />
          </svg>
        </div>
      </div>
    </div>
  );
}

// ============= HOLD =============

const HOLD_MS = 1100;
const OPEN_SECONDS = 8;

/** Press and keep pressing. Letting go early runs the ring back. */
function HoldKey({share, setShare, onDone}: {share: number; setShare: (share: number) => void; onDone: () => void}) {
  const frame = useRef(0);
  const start = useRef(0);
  const stop = () => {
    cancelAnimationFrame(frame.current);
    setShare(0);
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const run = (time: number) => {
    if (start.current === 0) start.current = time;
    const next = Math.min(1, (time - start.current) / HOLD_MS);
    setShare(next);
    if (next < 1) frame.current = requestAnimationFrame(run);
    else {
      setShare(0);
      onDone();
    }
  };
  const around = 2 * Math.PI * 58;
  return (
    <button
      type="button"
      aria-label="Unlock the door"
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = 0;
        frame.current = requestAnimationFrame(run);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={event => event.preventDefault()}
      onClick={event => {
        // From a keyboard or a screen reader there is nothing to hold.
        if (event.detail === 0) onDone();
      }}
      {...stylex.props(shell.tap, s.hold)}>
      <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
        <circle cx="66" cy="66" r="58" fill="none" stroke="var(--color-accent-muted)" strokeWidth="8" />
        <circle
          cx="66"
          cy="66"
          r="58"
          fill="none"
          stroke="var(--brass)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={\`\${share * around} \${around}\`}
          opacity={share > 0 ? 1 : 0}
          transform="rotate(-90 66 66)"
        />
        <circle cx="66" cy="66" r={48 - share * 4} fill="var(--color-accent)" />
        <g fill="none" stroke="var(--color-on-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="66" cy="56" r="9" />
          <path d="M66 65V86M66 78H74M66 86H72" />
        </g>
      </svg>
    </button>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0F1513)',
  '--color-background-body': 'light-dark(#EDF1EF, #070A09)',
  '--color-background-muted': 'light-dark(rgba(20,30,40,.06), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#14594A, #7FD1BA)',
  '--color-text-accent': 'light-dark(#14594A, #8FDCC6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06231C)',
  '--color-accent-muted': 'light-dark(#DFEDE8, #1B332D)',
  '--brass': 'light-dark(#B07B1E, #E9BC62)',
  '--sky-hi': 'light-dark(#5F7FC2, #0C1430)',
  '--sky-mid': 'light-dark(#C9A9C4, #232A55)',
  '--sky-low': 'light-dark(#FFC48C, #4B3A5E)',
  '--far': 'light-dark(#8E83A6, #171C38)',
  '--stone': 'light-dark(#EAD9C2, #6E6573)',
  '--stone-lo': 'light-dark(#C7AE94, #473F52)',
  '--trim': 'light-dark(#FFF5E4, #8E8391)',
  '--glass': 'light-dark(#6B7DA3, #1B2140)',
  '--lit': 'light-dark(#D9A766, #A97B45)',
  '--awning': '#1F6655',
  '--street': 'light-dark(#57505F, #14131F)',
  '--sign': 'light-dark(#14594A, #FFE0A0)',
  '--wall': 'light-dark(#DCE8E2, #22332E)',
  '--wall-stripe': 'light-dark(#D1E0D9, #263A34)',
  '--panel': 'light-dark(#F6F3EA, #2C3E38)',
  '--carpet': 'light-dark(#8C3B3B, #4B2023)',
  '--frame': 'light-dark(#FBF8F0, #3C4F48)',
  '--door': 'light-dark(#1C5C4D, #17483C)',
} as unknown as CSSProperties;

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
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '33px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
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
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const arrive = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const s = stylex.create({
  front: {position: 'relative', aspectRatio: '390 / 372'},
  fill: {display: 'block', width: '100%', height: '100%'},
  photo: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', animationName: arrive, animationDuration: '260ms'},
  sign: {
    fontSize: '14px',
    fontWeight: 700,
    letterSpacing: '0.16em',
    fill: 'var(--sign)',
  },
  spot: {
    position: 'absolute',
    display: 'grid',
    placeItems: 'center',
    width: '64px',
    height: '52px',
    marginInlineStart: '-32px',
    marginBlockStart: '-26px',
    borderRadius: '16px',
  },
  tag: {
    paddingInline: '9px',
    paddingBlock: '4px',
    borderRadius: '12px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    color: '#2B2110',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(20,16,40,.35)',
    transitionProperty: 'transform',
    transitionDuration: '180ms',
  },
  tagOn: {color: '#FFFFFF', backgroundColor: '#14594A', transform: 'scale(1.14)'},
  about: {paddingInline: '20px', paddingBlockStart: '18px', paddingBlockEnd: '22px'},
  topLine: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px'},
  price: {fontSize: '17px', fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  facts: {marginBlockStart: '2px'},
  picture: {
    height: '176px',
    marginBlockStart: '16px',
    marginBlockEnd: '14px',
    borderRadius: '20px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-muted)',
  },
  dates: {textAlign: 'end', paddingInlineEnd: '10px'},

  hall: {position: 'relative', aspectRatio: '390 / 356'},
  opening: {
    position: 'absolute',
    insetInlineStart: '28.46%',
    insetBlockStart: '6.74%',
    width: '43.08%',
    height: '85.4%',
    overflow: 'hidden',
    perspective: '900px',
    backgroundColor: '#3A2A1E',
  },
  leaf: {
    position: 'absolute',
    inset: 0,
    transformOrigin: 'left center',
    transitionProperty: 'transform',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)',
  },
  leafOpen: {transform: 'rotateY(-74deg)'},
  doorNumber: {fontSize: '30px', fontWeight: 700, letterSpacing: '0.06em', fill: '#F1D08A'},
  keyArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
    paddingBlockStart: '18px',
    paddingBlockEnd: '22px',
    paddingInline: '20px',
    textAlign: 'center',
  },
  hold: {width: '132px', height: '132px', borderRadius: '50%', touchAction: 'none', userSelect: 'none'},
  opened: {
    display: 'grid',
    placeItems: 'center',
    width: '132px',
    height: '132px',
    borderRadius: '50%',
    fontSize: '48px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-text-success)',
    backgroundColor: 'var(--color-success-muted)',
  },
  lines: {margin: 0, paddingInline: '20px', listStyleType: 'none'},
  line: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '56px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  value: {fontSize: '15px', fontWeight: 600, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  extrasTitle: {paddingInline: '20px', paddingBlockStart: '24px', paddingBlockEnd: '12px'},
  extras: {display: 'flex', flexWrap: 'wrap', gap: '8px', paddingInline: '20px', paddingBlockEnd: '32px'},
  extra: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '7px',
    height: '44px',
    paddingInline: '15px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 500,
    backgroundColor: {default: 'var(--color-background-muted)', ':hover': 'var(--color-overlay-pressed)'},
  },
  extraOn: {color: 'var(--color-text-accent)', backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  bill: {display: 'grid', gridTemplateColumns: '1fr auto', rowGap: '12px', margin: 0, fontSize: '16px', lineHeight: '22px'},
  billValue: {margin: 0, textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  total: {
    paddingBlockStart: '12px',
    fontSize: '19px',
    fontWeight: 700,
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
});

// ============= PAGE =============

export default function MobileHotelKeyCheckin() {
  const [room, setRoom] = useState(ROOMS[0]);
  const [isIn, setIsIn] = useState(false);
  const [share, setShare] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [extras, setExtras] = useState<string[]>([]);
  const [isBillOpen, setIsBillOpen] = useState(false);
  const isOpen = seconds > 0;

  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setSeconds(each => each - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const open = useCallback(() => setSeconds(OPEN_SECONDS), []);

  const nights = room.rate * NIGHTS;
  const tax = Math.round(nights * 0.15);
  const resort = 35 * NIGHTS;
  const total = nights + tax + resort;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true">
            <path d="M2 27V12Q2 1 13 1T24 12V27Z" fill="var(--color-accent)" />
            <circle cx="13" cy="13" r="4" fill="var(--canvas)" />
            <path d="M13 14L16.5 22H9.5Z" fill="var(--canvas)" />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            {isIn ? \`Room \${room.number}\` : 'Welcome, Maya'}
          </Heading>
          <span {...stylex.props(shell.note, s.dates)}>July 2 to 5</span>
        </header>

        {isIn ? (
          <main key="in" {...stylex.props(shell.scroll)}>
            <Door room={room} isOpen={isOpen} share={share} />
            <div {...stylex.props(s.keyArea)}>
              {isOpen ? (
                <div aria-hidden="true" {...stylex.props(s.opened)}>
                  {seconds}
                </div>
              ) : (
                <HoldKey share={share} setShare={setShare} onDone={open} />
              )}
              <p aria-live="polite" {...stylex.props(shell.strong)}>
                {isOpen ? 'Unlocked. Come on in.' : share > 0 ? 'Keep holding' : 'Hold to unlock'}
              </p>
            </div>
            <ul {...stylex.props(s.lines)}>
              <li {...stylex.props(s.line)}>
                <Icon icon={WifiIcon} size="md" />
                <span {...stylex.props(shell.body, shell.grow)}>Ardmore Guest</span>
                <span {...stylex.props(s.value)}>lantern-{room.number}</span>
              </li>
              <li {...stylex.props(s.line)}>
                <Icon icon={LockIcon} size="md" />
                <span {...stylex.props(shell.body, shell.grow)}>This key works until</span>
                <span {...stylex.props(s.value)}>
                  Sunday, {extras.includes(EXTRAS[1]) ? '1 PM' : '11 AM'}
                </span>
              </li>
              <li>
                <button type="button" onClick={() => setIsBillOpen(true)} {...stylex.props(shell.tap, s.line)}>
                  <Icon icon={ReceiptIcon} size="md" />
                  <span {...stylex.props(shell.body, shell.grow)}>Your bill, Visa ending 4417</span>
                  <span {...stylex.props(s.value)}>\${total}</span>
                  <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                </button>
              </li>
            </ul>
            <Heading level={2} xstyle={[shell.section, s.extrasTitle]}>
              Send something up
            </Heading>
            <div {...stylex.props(s.extras)}>
              {EXTRAS.map(extra => {
                const isOn = extras.includes(extra);
                return (
                  <button
                    key={extra}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() =>
                      setExtras(list => (isOn ? list.filter(each => each !== extra) : [...list, extra]))
                    }
                    {...stylex.props(shell.tap, s.extra, isOn && s.extraOn)}>
                    <Icon icon={isOn ? CheckIcon : PlusIcon} size="sm" />
                    {extra}
                  </button>
                );
              })}
            </div>
          </main>
        ) : (
          <main key="out" {...stylex.props(shell.scroll)}>
            <Front picked={room} onPick={setRoom} />
            <section aria-live="polite" {...stylex.props(s.about)}>
              <div {...stylex.props(s.topLine)}>
                <Heading level={2} xstyle={shell.title}>
                  Room {room.number}
                </Heading>
                <span {...stylex.props(s.price)}>\${room.rate} a night</span>
              </div>
              <p {...stylex.props(shell.body, s.facts)}>
                {room.floor}, {room.bed.toLowerCase()}, {room.viewName.toLowerCase()}
              </p>
              <div {...stylex.props(s.picture)}>
                <RoomPicture room={room} />
              </div>
              <p {...stylex.props(shell.note)}>{room.about}</p>
            </section>
          </main>
        )}

        <footer {...stylex.props(shell.dock)}>
          {isIn ? (
            <Button
              label={isOpen ? 'Lock it now' : 'Pick a different room'}
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                if (isOpen) setSeconds(0);
                else setIsIn(false);
              }}
            />
          ) : (
            <Button
              label={\`Check in to \${room.number}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsIn(true)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isBillOpen}
        onOpenChange={setIsBillOpen}
        label="Your bill"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <Heading level={2} xstyle={shell.title}>
            Your bill
          </Heading>
          <dl {...stylex.props(s.bill)}>
            <dt>
              Room {room.number}, {NIGHTS} nights at \${room.rate}
            </dt>
            <dd {...stylex.props(s.billValue)}>\${nights}</dd>
            <dt>Tax, 15%</dt>
            <dd {...stylex.props(s.billValue)}>\${tax}</dd>
            <dt>Resort fee, $35 a night</dt>
            <dd {...stylex.props(s.billValue)}>\${resort}</dd>
            <dt {...stylex.props(s.total)}>Total</dt>
            <dd {...stylex.props(s.billValue, s.total)}>\${total}</dd>
          </dl>
          <p {...stylex.props(shell.note)}>Held on Visa ending 4417. Charged at checkout.</p>
          <Button
            label="Done"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => setIsBillOpen(false)}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};