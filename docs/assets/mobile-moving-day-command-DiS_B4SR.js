var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vanward, Moving Day Command: will you make it out by five?
 *
 * Frame: header | the answer as a sentence | the truck, cut open, filling up as
 * you load it | the afternoon as one bar against the deadline | the jobs left,
 * by stage, some waiting on others | dock that either finishes the next job or,
 * when you are behind, offers to cut some.
 *
 * The job list is the only state. The minutes left, the finish time, the bar, the
 * truck, and what is unlocked all come from it, so ticking off the couch puts it
 * in the truck and frees the job after it.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one color per stage and red for time you don't have.
 * Late is always written out.
 *
 * Fixture policy: fixed at 1:40 PM with the keys due at 5:00. No clock is read.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, LockIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type Stage = 'pack' | 'load' | 'clean' | 'keys';
type Cargo = 'fridge' | 'mattresses' | 'couch' | 'boxes1' | 'boxes2' | 'fragile';

interface Job {
  id: string;
  stage: Stage;
  name: string;
  who: string;
  minutes: number;
  isDone: boolean;
  after?: string;
  cargo?: Cargo;
}

const STAGES: {id: Stage; name: string}[] = [
  {id: 'pack', name: 'Pack'},
  {id: 'load', name: 'Load'},
  {id: 'clean', name: 'Clean'},
  {id: 'keys', name: 'Keys'},
];

const JOBS: Job[] = [
  {id: 'kitchen', stage: 'pack', name: 'Pack the kitchen', who: 'Priya', minutes: 25, isDone: true},
  {id: 'apart', stage: 'pack', name: 'Take the couch apart', who: 'Priya', minutes: 15, isDone: false},
  {id: 'tools', stage: 'pack', name: 'Pack the garage tools', who: 'Dev', minutes: 20, isDone: false},
  {id: 'misc', stage: 'pack', name: 'Pack the garage shelves', who: 'Dev', minutes: 15, isDone: false},
  {id: 'beds', stage: 'load', name: 'Load the fridge and beds', who: 'Maya', minutes: 30, isDone: true},
  {id: 'couch', stage: 'load', name: 'Load the couch', who: 'Maya', minutes: 25, isDone: false, after: 'apart', cargo: 'couch'},
  {id: 'boxes1', stage: 'load', name: 'Load the kitchen boxes', who: 'Maya', minutes: 20, isDone: false, after: 'couch', cargo: 'boxes1'},
  {id: 'boxes2', stage: 'load', name: 'Load the closet boxes', who: 'Dev', minutes: 20, isDone: false, after: 'boxes1', cargo: 'boxes2'},
  {id: 'fragile', stage: 'load', name: 'Load lamps and plants', who: 'Dev', minutes: 15, isDone: false, after: 'boxes2', cargo: 'fragile'},
  {id: 'vacuum', stage: 'clean', name: 'Vacuum the bedrooms', who: 'Sam', minutes: 20, isDone: false},
  {id: 'wipeK', stage: 'clean', name: 'Wipe down the kitchen', who: 'Sam', minutes: 15, isDone: false},
  {id: 'wipeB', stage: 'clean', name: 'Wipe down the bathrooms', who: 'Sam', minutes: 10, isDone: false},
  {id: 'patch', stage: 'clean', name: 'Patch the nail holes', who: 'Priya', minutes: 10, isDone: false},
  {id: 'walk', stage: 'keys', name: 'Walk through with the agent', who: 'Maya', minutes: 25, isDone: false, after: 'fragile'},
  {id: 'meter', stage: 'keys', name: 'Photograph the meters', who: 'Sam', minutes: 10, isDone: false},
  {id: 'drop', stage: 'keys', name: 'Drop off the keys', who: 'Maya', minutes: 10, isDone: false, after: 'walk'},
];

const CUTS: {id: string; jobs: string[]; saves: number; name: string; cost: string}[] = [
  {id: 'tools', jobs: ['tools'], saves: 20, name: 'Leave the garage tools', cost: 'Your brother can fetch them on Sunday'},
  {id: 'misc', jobs: ['misc'], saves: 15, name: 'Leave the garage shelves', cost: 'The new tenant said she’d keep them'},
  {id: 'patch', jobs: ['patch'], saves: 10, name: 'Skip the nail holes', cost: 'About $40 off your deposit'},
  {id: 'vacuum', jobs: ['vacuum'], saves: 20, name: 'Skip the vacuuming', cost: 'About $75 off your deposit'},
];

const NOW = 13 * 60 + 40;
const DUE = 17 * 60;

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${hour > 12 ? hour - 12 : hour}:\${String(minutes % 60).padStart(2, '0')}\`;
}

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

// ============= TRUCK =============

function BoxShape({x, y, w, h}: {x: number; y: number; w: number; h: number}) {
  return (
    <g>
      <rect x={x + 0.75} y={y + 0.75} width={w - 1.5} height={h - 1.5} rx="2" fill="var(--box)" />
      <rect x={x + w / 2 - 3} y={y + 0.75} width="6" height={h - 1.5} fill="var(--tape)" />
      <path d={\`M\${x + 4} \${y + h - 7}h7\`} stroke="var(--tape)" strokeWidth="2.5" />
    </g>
  );
}

const CARGO: {id: Cargo; x: number; y: number; w: number; h: number; art: ReactNode}[] = [
  {
    id: 'fridge',
    x: 226,
    y: 60,
    w: 36,
    h: 82,
    art: (
      <>
        <rect x="226" y="60" width="36" height="82" rx="5" fill="#DCE5E8" />
        <path d="M226 88H262" stroke="#B7C3C8" strokeWidth="2" />
        <path d="M232 72V81M232 95V110" stroke="#8D9CA3" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'mattresses',
    x: 188,
    y: 38,
    w: 34,
    h: 104,
    art: (
      <>
        {[188, 206].map(x => (
          <g key={x}>
            <rect x={x} y="38" width="16" height="104" rx="6" fill="#E4DAF1" />
            <path d={\`M\${x + 8} 48V132\`} stroke="#A995C6" strokeWidth="2" strokeDasharray="1 8" strokeLinecap="round" />
            <path d={\`M\${x + 2} 42V138\`} stroke="#A995C6" strokeWidth="2" />
          </g>
        ))}
      </>
    ),
  },
  {
    id: 'couch',
    x: 90,
    y: 98,
    w: 94,
    h: 44,
    art: (
      <>
        <rect x="98" y="98" width="78" height="32" rx="8" fill="#3F7F73" />
        <rect x="90" y="110" width="18" height="28" rx="7" fill="#4F9587" />
        <rect x="166" y="110" width="18" height="28" rx="7" fill="#4F9587" />
        <rect x="106" y="117" width="31" height="19" rx="4" fill="#5CA898" />
        <rect x="137" y="117" width="31" height="19" rx="4" fill="#5CA898" />
        <path d="M97 138V142M177 138V142" stroke="#5A3A22" strokeWidth="4" />
      </>
    ),
  },
  {
    id: 'boxes1',
    x: 90,
    y: 38,
    w: 94,
    h: 58,
    art: (
      <>
        <BoxShape x={90} y={67} w={33} h={29} />
        <BoxShape x={123} y={67} w={28} h={29} />
        <BoxShape x={151} y={67} w={33} h={29} />
        <BoxShape x={96} y={41} w={38} h={26} />
        <BoxShape x={136} y={45} w={42} h={22} />
      </>
    ),
  },
  {
    id: 'boxes2',
    x: 52,
    y: 62,
    w: 35,
    h: 80,
    art: (
      <>
        <BoxShape x={52} y={114} w={35} h={28} />
        <BoxShape x={52} y={88} w={35} h={26} />
        <BoxShape x={55} y={64} w={29} h={24} />
      </>
    ),
  },
  {
    id: 'fragile',
    x: 18,
    y: 78,
    w: 32,
    h: 64,
    art: (
      <>
        <path d="M24 126H43L40 142H27Z" fill="#C96A45" />
        <path d="M33 126C33 112 24 108 20 110C20 118 26 122 33 126C34 104 46 100 49 104C48 114 41 120 33 126C32 100 30 92 34 86C40 92 38 110 33 126Z" fill="#5E9B4A" />
      </>
    ),
  },
];

function Truck({loaded, next}: {loaded: Cargo[]; next?: Cargo}) {
  const left = CARGO.length - loaded.length;
  return (
    <svg
      viewBox="-20 0 390 196"
      role="img"
      aria-label={left === 0 ? 'The truck is full' : \`The truck, with \${left} loads still to go in\`}
      {...stylex.props(s.truck)}>
      <rect x="-20" width="390" height="196" fill="var(--sky)" />
      <path d="M-20 142V92H-4V74H22V60H48V142ZM300 142V80H330V56H372V142Z" fill="var(--town)" />
      <path d="M-14 100h6M-14 112h6M2 84h6M2 98h6M30 70h6M308 92h6M308 106h6M340 68h8M340 84h8M340 100h8" stroke="var(--sky)" strokeWidth="5" />
      <rect x="-20" y="164" width="390" height="32" fill="var(--street)" />
      <path d="M-10 180H40M80 180H130M170 180H220M260 180H310M350 180H380" stroke="var(--sky)" strokeWidth="3" opacity="0.6" />
      <path d="M-20 162L12 146" stroke="var(--steel)" strokeWidth="5" strokeLinecap="round" />
      <rect x="10" y="26" width="258" height="122" rx="8" fill="var(--truck)" />
      <rect x="16" y="33" width="248" height="110" rx="3" fill="var(--hold)" />
      <path d="M57 33V143M98 33V143M139 33V143M180 33V143M221 33V143" stroke="#000" strokeOpacity="0.07" strokeWidth="2" />
      <path d="M272 62H300C308 62 312 66 316 74L326 98C334 100 338 104 338 112V140C338 145 335 148 330 148H272Z" fill="var(--truck)" />
      <path d="M284 72H299C303 72 305 74 307 78L315 98H284Z" fill="var(--glass)" />
      <path d="M290 108H299" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
      <path d="M331 116H338V126H331Z" fill="#FFE39A" />
      <rect x="10" y="146" width="326" height="8" rx="3" fill="var(--steel)" />
      {[62, 100, 304].map(x => (
        <g key={x} transform={\`translate(\${x} 156)\`}>
          <circle r="16" fill="#1C1F22" />
          <circle r="8" fill="#C9D1D4" />
          <circle r="2.5" fill="#1C1F22" />
        </g>
      ))}
      {CARGO.map(item =>
        loaded.includes(item.id) ? (
          <g key={item.id} {...stylex.props(s.loaded)}>
            {item.art}
          </g>
        ) : (
          <rect
            key={item.id}
            x={item.x + 1}
            y={item.y + 1}
            width={item.w - 2}
            height={item.h - 2}
            rx="5"
            fill={item.id === next ? 'var(--next)' : 'none'}
            stroke={item.id === next ? 'var(--truck)' : 'var(--ghost)'}
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        ),
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #131619)',
  '--color-background-body': 'light-dark(#EDF1F3, #0A0C0E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E2328)',
  '--color-text-primary': 'light-dark(#1B2228, #EEF2F4)',
  '--color-text-secondary': 'light-dark(#56636C, #A9B4BB)',
  '--color-accent': 'light-dark(#BF3B0C, #FF9B6B)',
  '--color-text-accent': 'light-dark(#BF3B0C, #FF9B6B)',
  '--color-on-accent': 'light-dark(#FFFFFF, #331002)',
  '--color-border': 'light-dark(#E2E8EB, #2B3238)',
  '--color-neutral': 'light-dark(#EDF1F3, #293037)',
  '--sky': 'light-dark(#D5EAF4, #1B2A36)',
  '--town': 'light-dark(#BEDBEA, #24394A)',
  '--street': 'light-dark(#9DB4C0, #0E161D)',
  '--truck': 'light-dark(#E4572A, #E4572A)',
  '--hold': 'light-dark(#FFF1E4, #3A2A23)',
  '--glass': 'light-dark(#CDE8F2, #A7CBDA)',
  '--steel': 'light-dark(#4F5E68, #7C8B95)',
  '--ghost': 'light-dark(#D9B9A0, #6E5549)',
  '--next': 'light-dark(rgba(228,87,42,0.16), rgba(228,87,42,0.32))',
  '--box': 'light-dark(#D6A26A, #C6935D)',
  '--tape': 'light-dark(#F0D2A8, #E3BE8D)',
  '--pack': '#E0A458',
  '--load': '#EC6A3F',
  '--clean': '#5CACC6',
  '--keys': '#66AD9D',
  '--late': 'light-dark(#B3122E, #FF8A98)',
  '--late-wash': 'light-dark(#FBD9DD, #4D1822)',
  '--good': 'light-dark(#1F6B45, #83D6A9)',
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
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    marginBlock: '0 4px',
    marginInline: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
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
  list: {listStyleType: 'none', margin: 0, padding: 0},
  cta: {height: '50px', paddingInline: '20px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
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

const settle = stylex.keyframes({
  from: {opacity: 0, transform: 'translate(-24px, -10px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  truck: {display: 'block', width: 'calc(100% + 40px)', marginInline: '-20px', marginBlockStart: '14px'},
  loaded: {
    animationName: {default: settle, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '420ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  day: {position: 'relative', marginBlockStart: '18px', paddingBlockEnd: '26px'},
  bar: {display: 'flex', gap: '3px', height: '44px'},
  block: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 0,
    flexBasis: 0,
    borderRadius: '10px',
    overflow: 'hidden',
    color: '#14181B',
    fontSize: '14px',
    fontWeight: 700,
    transitionProperty: 'flex-grow',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  spare: {
    backgroundColor: 'transparent',
    boxShadow: 'inset 0 0 0 2px var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
  },
  five: {
    position: 'absolute',
    top: '-6px',
    height: '56px',
    width: '3px',
    marginInlineStart: '-1.5px',
    borderRadius: '2px',
    backgroundColor: 'var(--color-text-primary)',
    boxShadow: '0 0 0 2px var(--canvas)',
  },
  late: {
    position: 'absolute',
    top: 0,
    height: '44px',
    borderStartEndRadius: '10px',
    borderEndEndRadius: '10px',
    backgroundImage:
      'repeating-linear-gradient(45deg, rgba(179,18,46,0.85) 0 5px, rgba(179,18,46,0.35) 5px 10px)',
  },
  tick: {
    position: 'absolute',
    bottom: 0,
    fontSize: '13px',
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  tickLate: {color: 'var(--late)', fontWeight: 600},
  stage: {marginBlockStart: '22px'},
  head: {display: 'flex', alignItems: 'center', gap: '10px', paddingBlockEnd: '2px'},
  swatch: {width: '12px', height: '12px', borderRadius: '4px'},
  job: {
    display: 'grid',
    gridTemplateColumns: '28px 1fr auto',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    minHeight: '62px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    cursor: {default: 'pointer', ':disabled': 'default'},
  },
  mark: {
    display: 'grid',
    placeItems: 'center',
    width: '28px',
    height: '28px',
    borderRadius: '14px',
    boxShadow: 'inset 0 0 0 2px var(--color-text-secondary)',
    color: 'var(--color-text-secondary)',
  },
  markDone: {boxShadow: 'none', backgroundColor: 'var(--color-text-primary)', color: 'var(--canvas)'},
  markLocked: {boxShadow: 'none', backgroundColor: 'var(--color-neutral)'},
  quiet: {color: 'var(--color-text-secondary)', fontWeight: 500},
  cut: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    minHeight: '70px',
    paddingBlock: '10px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  good: {color: 'var(--good)'},
  bad: {color: 'var(--late)'},
});

/** The rest of the afternoon, to scale. Anything past five is time you don't have. */
function Afternoon({jobs}: {jobs: Job[]}) {
  const need = jobs.reduce((sum, job) => sum + (job.isDone ? 0 : job.minutes), 0);
  const have = DUE - NOW;
  const whole = Math.max(need, have);
  const five = (have / whole) * 100;
  const over = need - have;
  const blocks = STAGES.map(stage => ({
    ...stage,
    minutes: jobs.filter(job => job.stage === stage.id && !job.isDone).reduce((sum, job) => sum + job.minutes, 0),
  })).filter(stage => stage.minutes > 0);
  return (
    <div
      role="img"
      aria-label={\`\${need} minutes of work, \${have} minutes until 5:00\`}
      {...stylex.props(s.day)}>
      <div {...stylex.props(s.bar)}>
        {blocks.map(block => (
          <span
            key={block.id}
            {...stylex.props(s.block)}
            style={{flexGrow: block.minutes, backgroundColor: \`var(--\${block.id})\`}}>
            {block.minutes / whole > 0.17 && !(over > 0 && block.id === 'keys') ? block.name : ''}
          </span>
        ))}
        {over < 0 && (
          <span {...stylex.props(s.block, s.spare)} style={{flexGrow: -over}}>
            {-over / whole > 0.17 ? 'Spare' : ''}
          </span>
        )}
      </div>
      {over > 0 && (
        <>
          <span {...stylex.props(s.late)} style={{left: \`\${five}%\`, right: 0}} />
          <span {...stylex.props(s.five)} style={{left: \`\${five}%\`}} />
        </>
      )}
      <span {...stylex.props(s.tick, shell.num)} style={{left: 0}}>
        Now, {clock(NOW)}
      </span>
      <span
        {...stylex.props(s.tick, shell.num)}
        style={over > 0 ? {left: \`\${five}%\`, transform: 'translateX(-50%)'} : {right: 0}}>
        {over > 0 ? '5:00' : 'Keys, 5:00'}
      </span>
      {over > 14 && <span {...stylex.props(s.tick, shell.num, s.tickLate)} style={{right: 0}}>{clock(NOW + need)}</span>}
    </div>
  );
}

// ============= PAGE =============

export default function MobileMovingDayCommand() {
  const [jobs, setJobs] = useState(JOBS);
  const [cut, setCut] = useState<string[]>([]);
  const [draft, setDraft] = useState(['tools', 'misc']);
  const [isCutting, setIsCutting] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  const active = jobs.filter(job => !cut.includes(job.id));
  const waitsOn = (job: Job) => active.find(each => each.id === job.after && !each.isDone);
  const need = active.reduce((sum, job) => sum + (job.isDone ? 0 : job.minutes), 0);
  const spare = DUE - NOW - need;
  const next = active.find(job => !job.isDone && !waitsOn(job));
  const loaded = CARGO.map(item => item.id).filter(
    id => id === 'fridge' || id === 'mattresses' || active.some(job => job.cargo === id && job.isDone),
  );
  const options = CUTS.filter(each => active.some(job => each.jobs.includes(job.id) && !job.isDone));
  const saving = options.filter(each => draft.includes(each.id)).reduce((sum, each) => sum + each.saves, 0);

  const toggle = (job: Job) => {
    const before = jobs;
    const after = jobs.map(each => (each.id === job.id ? {...each, isDone: !each.isDone} : each));
    setJobs(after);
    const freed = after.find(each => each.after === job.id && !each.isDone);
    setNote({
      text: job.isDone
        ? 'Back on the list.'
        : freed
          ? \`Done. Next up: \${freed.name.toLowerCase()}.\`
          : \`Done. \${job.minutes} minutes off the clock.\`,
      undo: () => setJobs(before),
    });
  };
  const accept = () => {
    const before = cut;
    setCut([...cut, ...options.filter(each => draft.includes(each.id)).flatMap(each => each.jobs)]);
    setIsCutting(false);
    setNote({text: \`Cut \${saving} minutes of work.\`, undo: () => setCut(before)});
  };

  const lateBy = -spare + saving * -1;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <path d="M2 6H12L18 14L12 22H2L8 14Z" fill="var(--truck)" />
              <path d="M15 6H20L26 14L20 22H15L21 14Z" fill="var(--color-text-primary)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Vanward</span>
            <span {...stylex.props(shell.note, shell.num)}>1:40 PM</span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {need === 0
                ? 'You’re out. Go home.'
                : spare < 0
                  ? \`You’re \${-spare} minutes behind\`
                  : spare === 0
                    ? 'Just enough time'
                    : \`\${spare} minutes to spare\`}
            </Heading>
            <p {...stylex.props(shell.note, shell.num)}>
              {need === 0
                ? 'Keys are in. The truck is all yours.'
                : \`At this pace the keys go back at \${clock(NOW + need)}.\`}
            </p>
          </div>

          <Truck loaded={loaded} next={active.find(job => job.cargo && !job.isDone)?.cargo} />
          {need > 0 && <Afternoon jobs={active} />}

          {STAGES.map(stage => {
            const members = active.filter(job => job.stage === stage.id);
            const left = members.reduce((sum, job) => sum + (job.isDone ? 0 : job.minutes), 0);
            return (
              <section key={stage.id} {...stylex.props(s.stage)}>
                <div {...stylex.props(s.head)}>
                  <span aria-hidden="true" {...stylex.props(s.swatch)} style={{backgroundColor: \`var(--\${stage.id})\`}} />
                  <Heading level={2} xstyle={[shell.h2, shell.grow]}>
                    {stage.name}
                  </Heading>
                  <span {...stylex.props(shell.note, shell.num)}>{left === 0 ? 'Done' : \`\${left} min\`}</span>
                </div>
                <ul {...stylex.props(shell.list)}>
                  {members.map(job => {
                    const blocker = job.isDone ? undefined : waitsOn(job);
                    return (
                      <li key={job.id}>
                        <button
                          type="button"
                          disabled={blocker !== undefined}
                          aria-pressed={job.isDone}
                          onClick={() => toggle(job)}
                          {...stylex.props(shell.tap, s.job)}>
                          <span {...stylex.props(s.mark, job.isDone && s.markDone, blocker !== undefined && s.markLocked)}>
                            {job.isDone && <Icon icon={CheckIcon} size="sm" color="inherit" />}
                            {blocker && <Icon icon={LockIcon} size="xsm" color="inherit" />}
                          </span>
                          <span {...stylex.props(shell.grow)}>
                            <span {...stylex.props(shell.strong, shell.clip, (job.isDone || blocker !== undefined) && s.quiet)}>
                              {job.name}
                            </span>
                            <span {...stylex.props(shell.note, shell.clip)}>
                              {blocker ? \`After: \${blocker.name.toLowerCase()}\` : job.who}
                            </span>
                          </span>
                          <span {...stylex.props(shell.note, shell.num)}>{job.isDone ? '' : \`\${job.minutes} min\`}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          {cut.length > 0 && (
            <section {...stylex.props(s.stage)}>
              <Heading level={2} xstyle={shell.h2}>
                Left behind
              </Heading>
              <ul {...stylex.props(shell.list)}>
                {jobs
                  .filter(job => cut.includes(job.id))
                  .map(job => (
                    <li key={job.id} {...stylex.props(s.cut)}>
                      <span {...stylex.props(shell.grow)}>
                        <span {...stylex.props(shell.strong, shell.clip, s.quiet)}>{job.name}</span>
                        <span {...stylex.props(shell.note, shell.num)}>{job.minutes} min</span>
                      </span>
                      <Button
                        label="Put back"
                        variant="secondary"
                        xstyle={shell.cta}
                        onClick={() => setCut(cut.filter(id => id !== job.id))}
                      />
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {spare < 0 && options.length > 0 ? (
            <Button
              label="Find some time"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setNote(null);
                setIsCutting(true);
              }}
            />
          ) : next ? (
            <div {...stylex.props(shell.row)}>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong, shell.clip)}>{next.name}</span>
                <span {...stylex.props(shell.note, shell.clip, shell.num)}>
                  {next.who}, {next.minutes} min
                </span>
              </span>
              <Button label="Done" variant="primary" xstyle={shell.cta} onClick={() => toggle(next)} />
            </div>
          ) : (
            <Button label="Start over" variant="secondary" width="100%" xstyle={shell.cta} onClick={() => {
              setJobs(JOBS);
              setCut([]);
              setNote(null);
            }} />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isCutting}
        onOpenChange={setIsCutting}
        label="Find some time"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div aria-live="polite">
            <Heading level={2} xstyle={shell.title}>
              What can you live without?
            </Heading>
            <p {...stylex.props(shell.note, shell.num, lateBy > 0 ? s.bad : s.good)}>
              {lateBy > 0
                ? \`Keys at \${clock(DUE + lateBy)}. Still \${lateBy} minutes behind.\`
                : \`Keys at \${clock(DUE + lateBy)}. \${lateBy === 0 ? 'Right on time.' : \`\${-lateBy} minutes to spare.\`}\`}
            </p>
          </div>
          <ul {...stylex.props(shell.list)}>
            {options.map(option => (
              <li key={option.id} {...stylex.props(s.cut)}>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.strong)}>{option.name}</span>
                  <span {...stylex.props(shell.note)} style={{display: 'block'}}>
                    {option.cost}
                  </span>
                </span>
                <span {...stylex.props(shell.strong, shell.num)} style={{whiteSpace: 'nowrap'}}>
                  {option.saves} min
                </span>
                <Switch
                  label={option.name}
                  isLabelHidden
                  value={draft.includes(option.id)}
                  onChange={isOn => setDraft(isOn ? [...draft, option.id] : draft.filter(id => id !== option.id))}
                />
              </li>
            ))}
          </ul>
          <Button
            label={saving === 0 ? 'Pick something to cut' : \`Cut \${saving} minutes\`}
            variant="primary"
            width="100%"
            isDisabled={saving === 0}
            xstyle={shell.cta}
            onClick={accept}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};