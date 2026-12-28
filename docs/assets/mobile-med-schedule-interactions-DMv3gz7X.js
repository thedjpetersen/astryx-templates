var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Dovetail, Medication Schedule: a pill box that knows which pills don't mix.
 *
 * Frame: header | the one thing to know right now | the pill box, four wells you
 * can drag pills between | what is in the open well, with a check for each |
 * the pairs to keep apart, and how far apart they are today | dock with the next
 * right thing to do.
 *
 * Where each pill sits is the only state. Two pills that clash in one well are
 * tied together; pull them apart and the tie, the headline, the pair list, and
 * the dock all follow. Dragging is a shortcut: a tap on a pill has the same moves.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus amber for a clash, which is always written out too.
 * Pill art keeps its real colors in both schemes.
 *
 * Fixture policy: fixed at 12:40 PM on Friday, July 4. No clock is read.
 */

import {useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= MODEL =============

type SlotId = 'morning' | 'noon' | 'evening' | 'night';
type MedId =
  | 'levothyroxine' | 'sertraline' | 'metformin' | 'lisinopril'
  | 'ibuprofen' | 'calcium' | 'iron' | 'melatonin';

const SLOTS: {id: SlotId; name: string; time: string; at: number}[] = [
  {id: 'morning', name: 'Morning', time: '8:00 AM', at: 8 * 60},
  {id: 'noon', name: 'Noon', time: '12:30 PM', at: 12 * 60 + 30},
  {id: 'evening', name: 'Evening', time: '6:00 PM', at: 18 * 60},
  {id: 'night', name: 'Night', time: '10:00 PM', at: 22 * 60},
];

const MEDS: Record<MedId, {name: string; dose: string; why: string; how: string; left: number}> = {
  levothyroxine: {name: 'Levothyroxine', dose: '75 mcg', why: 'Thyroid', how: 'On an empty stomach', left: 30},
  sertraline: {name: 'Sertraline', dose: '50 mg', why: 'Mood', how: 'Any time, same time each day', left: 60},
  metformin: {name: 'Metformin', dose: '500 mg', why: 'Blood sugar', how: 'With food', left: 45},
  lisinopril: {name: 'Lisinopril', dose: '10 mg', why: 'Blood pressure', how: 'With a glass of water', left: 12},
  ibuprofen: {name: 'Ibuprofen', dose: '400 mg', why: 'Knee pain', how: 'With food', left: 24},
  calcium: {name: 'Calcium', dose: '600 mg', why: 'Bones', how: 'With food', left: 18},
  iron: {name: 'Iron', dose: '325 mg', why: 'Low iron', how: 'With orange juice, if you can', left: 90},
  melatonin: {name: 'Melatonin', dose: '3 mg', why: 'Sleep', how: 'Half an hour before bed', left: 7},
};

const PAIRS: {a: MedId; b: MedId; why: string}[] = [
  {a: 'ibuprofen', b: 'lisinopril', why: 'Ibuprofen weakens it and is hard on your kidneys.'},
  {a: 'calcium', b: 'iron', why: 'Calcium stops iron from being absorbed.'},
  {a: 'calcium', b: 'levothyroxine', why: 'Calcium blocks thyroid medicine for four hours.'},
];

interface Dose {
  id: string;
  med: MedId;
  slot: SlotId;
  isTaken: boolean;
}

const DOSES: Dose[] = [
  {id: 'd1', med: 'levothyroxine', slot: 'morning', isTaken: true},
  {id: 'd2', med: 'sertraline', slot: 'morning', isTaken: true},
  {id: 'd3', med: 'metformin', slot: 'morning', isTaken: true},
  {id: 'd4', med: 'lisinopril', slot: 'noon', isTaken: false},
  {id: 'd5', med: 'ibuprofen', slot: 'noon', isTaken: false},
  {id: 'd6', med: 'calcium', slot: 'noon', isTaken: false},
  {id: 'd7', med: 'metformin', slot: 'evening', isTaken: false},
  {id: 'd8', med: 'iron', slot: 'evening', isTaken: false},
  {id: 'd9', med: 'melatonin', slot: 'night', isTaken: false},
];

const NOW = 12 * 60 + 40;

const slotOf = (id: SlotId) => SLOTS.find(slot => slot.id === id)!;
const lower = (id: MedId) => MEDS[id].name.toLowerCase();

interface Clash {
  a: Dose;
  b: Dose;
  why: string;
}

function clashesIn(doses: Dose[], slot: SlotId): Clash[] {
  const here = doses.filter(dose => dose.slot === slot && !dose.isTaken);
  return PAIRS.flatMap(pair => {
    const a = here.find(dose => dose.med === pair.a);
    const b = here.find(dose => dose.med === pair.b);
    return a && b ? [{a, b, why: pair.why}] : [];
  });
}

/** The nearest later slot, then an earlier one, where this pill clashes with nothing. */
function saferSlot(doses: Dose[], dose: Dose): SlotId | undefined {
  const from = slotOf(dose.slot).at;
  return SLOTS.filter(slot => slot.at > from && slot.id !== 'night')
    .concat(SLOTS.filter(slot => slot.id === 'night'))
    .find(slot => {
      const moved = doses.map(each => (each.id === dose.id ? {...each, slot: slot.id} : each));
      return clashesIn(moved, slot.id).length === 0 && slot.at > from;
    })?.id;
}

function gap(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return minutes % 60 === 0 ? \`\${hours} hours apart\` : \`\${hours}½ hours apart\`;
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

// ============= PILL ART =============

function Capsule({left, right}: {left: string; right: string}) {
  return (
    <>
      <path d="M28 15H16A13 13 0 0 0 16 41H28Z" fill={left} />
      <path d="M28 15H40A13 13 0 0 1 40 41H28Z" fill={right} />
      <path d="M14 21H42" stroke="#fff" strokeOpacity="0.6" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M28 15V41" stroke="#000" strokeOpacity="0.15" strokeWidth="1.5" />
    </>
  );
}

const PILLS: Record<MedId, ReactNode> = {
  levothyroxine: (
    <>
      <circle cx="28" cy="28" r="12" fill="#B79BE0" />
      <path d="M20.5 28H35.5" stroke="#8264B4" strokeWidth="2" />
      <path d="M20 23A10 10 0 0 1 28 18" stroke="#fff" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  sertraline: <Capsule left="#F4C542" right="#FBF6E8" />,
  metformin: (
    <>
      <rect x="6" y="17" width="44" height="22" rx="11" fill="#FFFFFF" />
      <path d="M28 18.500V37.5" stroke="#C3CCD6" strokeWidth="2" />
      <path d="M13 35.500H43" stroke="#D5DDE6" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  lisinopril: (
    <>
      <circle cx="28" cy="28" r="14.5" fill="#F08FA0" />
      <circle cx="28" cy="28" r="10.5" fill="none" stroke="#D66A7E" strokeWidth="1.5" />
      <path d="M28 18V38" stroke="#D66A7E" strokeWidth="2" />
      <path d="M17.5 23A12 12 0 0 1 24 16.8" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  ibuprofen: (
    <>
      <ellipse cx="28" cy="28" rx="20" ry="13" fill="#D2532E" />
      <path d="M14 23C18 18.5 26 17.5 32 18" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" fill="none" />
      <text x="28" y="33" textAnchor="middle" fontSize="11" fontWeight="700" fill="#8E3014">400</text>
    </>
  ),
  calcium: (
    <>
      <rect x="4" y="14" width="48" height="28" rx="14" fill="#F3EDDC" />
      <path d="M12 20.500H40" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M13 37.500H43" stroke="#D8CFB6" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 16V40" stroke="#D8CFB6" strokeWidth="2" />
    </>
  ),
  iron: (
    <>
      <circle cx="28" cy="28" r="14" fill="#3E7D5A" />
      <path d="M18 23.500A11.5 11.5 0 0 1 24.5 17.5" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" fill="none" />
      <text x="28" y="33" textAnchor="middle" fontSize="13" fontWeight="700" fill="#A9D8BC">Fe</text>
    </>
  ),
  melatonin: <Capsule left="#33489E" right="#8FA5EC" />,
};

const LEAN: Record<MedId, number> = {
  levothyroxine: -20,
  sertraline: -28,
  metformin: 18,
  lisinopril: 12,
  ibuprofen: -14,
  calcium: 24,
  iron: 0,
  melatonin: -34,
};

function Pill({med, size, isTaken = false}: {med: MedId; size: number; isTaken?: boolean}) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true" {...stylex.props(s.pill, isTaken && s.pillTaken)}>
      <g transform={\`rotate(\${LEAN[med]} 28 28)\`}>{PILLS[med]}</g>
    </svg>
  );
}

// ============= PILL BOX =============

/** Where pills rest in a well of 100 by 100, by how many there are. */
const SEATS: [number, number][][] = [
  [],
  [[50, 50]],
  [[30, 42], [70, 60]],
  [[25, 36], [75, 40], [48, 76]],
  [[25, 32], [74, 30], [30, 74], [75, 72]],
  [[22, 28], [62, 24], [84, 58], [22, 72], [56, 76]],
  [[20, 28], [52, 22], [82, 32], [22, 74], [52, 74], [82, 76]],
];

function Box({
  doses,
  openSlot,
  onOpenSlot,
  onOpenDose,
  onMove,
}: {
  doses: Dose[];
  openSlot: SlotId;
  onOpenSlot: (slot: SlotId) => void;
  onOpenDose: (id: string) => void;
  onMove: (dose: Dose, slot: SlotId) => void;
}) {
  const start = useRef({x: 0, y: 0, didDrag: false});
  const [drag, setDrag] = useState<{id: string; x: number; y: number; over: SlotId | null} | null>(null);

  const wellAt = (event: PointerEvent): SlotId | null => {
    const hit = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find(each => each instanceof HTMLElement && each.dataset.slot);
    return hit ? ((hit as HTMLElement).dataset.slot as SlotId) : null;
  };

  return (
    <div {...stylex.props(s.box)}>
      {SLOTS.map(slot => {
        const here = doses.filter(dose => dose.slot === slot.id);
        const seats = SEATS[Math.min(here.length, SEATS.length - 1)];
        const clashes = clashesIn(doses, slot.id);
        const isTarget = drag?.over === slot.id && doses.find(each => each.id === drag.id)?.slot !== slot.id;
        const left = here.filter(dose => !dose.isTaken).length;
        return (
          <div
            key={slot.id}
            data-slot={slot.id}
            {...stylex.props(
              s.well,
              slot.id === openSlot && s.wellOpen,
              clashes.length > 0 && s.wellClash,
              isTarget && s.wellTarget,
            )}>
            <button
              type="button"
              aria-pressed={slot.id === openSlot}
              onClick={() => onOpenSlot(slot.id)}
              {...stylex.props(shell.tap, s.lid)}>
              <span {...stylex.props(shell.strong)}>{slot.name}</span>
              <span {...stylex.props(shell.note, shell.num)}>
                {here.length > 0 && left === 0 ? 'Taken' : slot.time.replace(':00', '')}
              </span>
            </button>
            <div {...stylex.props(s.floor)}>
              {clashes.map(clash => {
                const a = seats[here.indexOf(clash.a)];
                const b = seats[here.indexOf(clash.b)];
                const isPulled = drag?.id === clash.a.id || drag?.id === clash.b.id;
                if (!a || !b || isPulled) return null;
                return (
                  <svg key={clash.a.id + clash.b.id} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.tie)}>
                    <path
                      d={\`M\${a[0]} \${a[1]}Q\${(a[0] + b[0]) / 2} \${Math.min(a[1], b[1]) - 26} \${b[0]} \${b[1]}\`}
                      fill="none"
                      stroke="var(--clash)"
                      strokeWidth="5"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                );
              })}
              {here.map((dose, i) => {
                const seat = seats[i] ?? [50, 50];
                const held = drag?.id === dose.id ? drag : null;
                return (
                  <button
                    key={dose.id}
                    type="button"
                    aria-label={\`\${MEDS[dose.med].name}, \${slot.name}\${dose.isTaken ? ', taken' : ''}\`}
                    onPointerDown={event => {
                      start.current = {x: event.clientX, y: event.clientY, didDrag: false};
                      if (!dose.isTaken) event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={event => {
                      if (dose.isTaken || event.buttons === 0) return;
                      const x = event.clientX - start.current.x;
                      const y = event.clientY - start.current.y;
                      if (!held && Math.hypot(x, y) < 6) return;
                      start.current.didDrag = true;
                      setDrag({id: dose.id, x, y, over: wellAt(event)});
                    }}
                    onPointerUp={event => {
                      if (!held) return;
                      const over = wellAt(event);
                      setDrag(null);
                      if (over && over !== dose.slot) onMove(dose, over);
                    }}
                    onPointerCancel={() => setDrag(null)}
                    onClick={() => {
                      if (!start.current.didDrag) onOpenDose(dose.id);
                    }}
                    {...stylex.props(shell.tap, s.seat, held !== null && s.seatHeld)}
                    style={{
                      left: \`\${seat[0]}%\`,
                      top: \`\${seat[1]}%\`,
                      transform: \`translate(calc(-50% + \${held?.x ?? 0}px), calc(-50% + \${held?.y ?? 0}px)) scale(\${held ? 1.18 : 1})\`,
                    }}>
                    <Pill med={dose.med} size={54} isTaken={dose.isTaken} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#F8FAFE, #10131C)',
  '--color-background-body': 'light-dark(#E8EDF6, #090B11)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B2030)',
  '--color-text-primary': 'light-dark(#141B33, #ECF0FB)',
  '--color-text-secondary': 'light-dark(#52607F, #A6B0CB)',
  '--color-accent': 'light-dark(#2B49B5, #A5B9FF)',
  '--color-text-accent': 'light-dark(#2B49B5, #A5B9FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0F1C4C)',
  '--color-border': 'light-dark(#DDE4F1, #2A3145)',
  '--color-neutral': 'light-dark(#E8EDF8, #262D41)',
  '--box': 'light-dark(#A9C2EE, #2C3F70)',
  '--lip': 'light-dark(rgba(255,255,255,0.45), rgba(255,255,255,0.10))',
  '--well': 'light-dark(#D9E5FA, #1A2540)',
  '--well-open': 'light-dark(#EFF4FE, #243258)',
  '--well-shade': 'light-dark(rgba(36,62,128,0.28), rgba(0,0,0,0.55))',
  '--clash': 'light-dark(#E08600, #FFB13D)',
  '--clash-well': 'light-dark(#FFE9BF, #4A3510)',
  '--clash-text': 'light-dark(#8A4B00, #FFC670)',
  '--safe-text': 'light-dark(#1F6B45, #83D6A9)',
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
  section: {marginBlockStart: '28px'},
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

const s = stylex.create({
  brand: {fontSize: '17px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  pill: {display: 'block', filter: 'drop-shadow(0 3px 2px rgba(20,30,70,0.32))'},
  pillTaken: {opacity: 0.3, filter: 'grayscale(0.7)'},
  box: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginBlockStart: '18px',
    padding: '8px',
    borderRadius: '30px',
    backgroundColor: 'var(--box)',
    boxShadow: 'inset 0 2px 0 var(--lip), 0 14px 26px -16px rgba(20,40,110,0.6)',
  },
  well: {
    borderRadius: '23px',
    backgroundColor: 'var(--well)',
    boxShadow: 'inset 0 5px 10px var(--well-shade)',
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: '180ms',
  },
  wellOpen: {
    backgroundColor: 'var(--well-open)',
    boxShadow: 'inset 0 5px 10px var(--well-shade), 0 0 0 2.5px var(--color-accent)',
  },
  wellClash: {backgroundColor: 'var(--clash-well)'},
  wellTarget: {boxShadow: 'inset 0 5px 10px var(--well-shade), 0 0 0 4px var(--color-accent)'},
  lid: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    width: '100%',
    minHeight: '44px',
    paddingInline: '14px',
    paddingBlockStart: '11px',
    borderRadius: '23px',
  },
  floor: {position: 'relative', height: '112px', marginInline: '6px'},
  tie: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  seat: {
    position: 'absolute',
    borderRadius: '27px',
    touchAction: 'none',
    cursor: 'grab',
    transitionProperty: 'left, top',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  seatHeld: {zIndex: 5, cursor: 'grabbing', pointerEvents: 'auto'},
  dose: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '66px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  doseOpen: {display: 'flex', flexGrow: 1, alignItems: 'center', gap: '12px', minWidth: 0, minHeight: '60px'},
  check: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', marginInlineEnd: '-8px'},
  between: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'},
  pair: {
    display: 'flex',
    gap: '14px',
    paddingBlock: '14px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  two: {position: 'relative', flexShrink: 0, width: '62px', height: '44px'},
  second: {position: 'absolute', insetInlineStart: '24px', top: '8px'},
  bad: {fontSize: '14px', lineHeight: '20px', fontWeight: 600, color: 'var(--clash-text)'},
  good: {fontSize: '14px', lineHeight: '20px', fontWeight: 600, color: 'var(--safe-text)'},
  moves: {display: 'grid', gap: '8px'},
  move: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 24px',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    minHeight: '56px',
    paddingInline: '16px',
    borderRadius: '16px',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  moveOn: {boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
});

// ============= PAGE =============

export default function MobileMedScheduleInteractions() {
  const [doses, setDoses] = useState(DOSES);
  const [openSlot, setOpenSlot] = useState<SlotId>('noon');
  const [openDose, setOpenDose] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  const clash = SLOTS.flatMap(slot => clashesIn(doses, slot.id))[0];
  const slot = slotOf(openSlot);
  const here = doses.filter(dose => dose.slot === openSlot);
  const due = doses.filter(dose => !dose.isTaken && slotOf(dose.slot).at <= NOW);
  const next = SLOTS.find(each => doses.some(dose => dose.slot === each.id && !dose.isTaken));
  const nextCount = next ? doses.filter(dose => dose.slot === next.id && !dose.isTaken).length : 0;
  const fix = clash && saferSlot(doses, clash.a);
  const dose = doses.find(each => each.id === openDose);

  const commit = (after: Dose[], text: string) => {
    const before = doses;
    setDoses(after);
    setNote({text, undo: () => setDoses(before)});
  };
  const move = (item: Dose, to: SlotId, isFollowed = true) => {
    const after = doses.map(each => (each.id === item.id ? {...each, slot: to} : each));
    if (isFollowed) setOpenSlot(to);
    const bad = clashesIn(after, to)[0];
    commit(
      after,
      bad
        ? \`Careful, \${lower(bad.a.med)} and \${lower(bad.b.med)} clash.\`
        : \`\${MEDS[item.med].name} moved to \${slotOf(to).name.toLowerCase()}.\`,
    );
  };
  const take = (ids: string[], isTaken: boolean) =>
    commit(
      doses.map(each => (ids.includes(each.id) ? {...each, isTaken} : each)),
      isTaken ? \`\${ids.length} \${ids.length === 1 ? 'pill' : 'pills'} taken at 12:40.\` : 'Put back.',
    );

  const title = clash
    ? \`Don’t take \${lower(clash.a.med)} with \${lower(clash.b.med)}\`
    : next === undefined
      ? 'All done for today'
      : next.at <= NOW
        ? \`Time for \${nextCount} \${nextCount === 1 ? 'pill' : 'pills'}\`
        : \`Nothing more until \${next.time.replace(':00', '')}\`;

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
              <path d="M3 9a6 6 0 0 1 6 -6H15L12 9L16 14L12 19L15 25H9a6 6 0 0 1 -6 -6Z" fill="var(--color-accent)" />
              <path d="M17 3H19a6 6 0 0 1 6 6V19a6 6 0 0 1 -6 6H17L14 19L18 14L14 9Z" fill="var(--box)" />
            </svg>
            <span {...stylex.props(shell.grow, s.brand)}>Dovetail</span>
            <span {...stylex.props(shell.note, shell.num)}>Friday, 12:40 PM</span>
          </div>
          <div aria-live="polite">
            <Heading level={1} xstyle={shell.title}>
              {title}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {clash
                ? clash.why
                : next === undefined
                  ? 'Your next pills are at 8 tomorrow.'
                  : \`\${doses.filter(each => each.isTaken).length} of \${doses.length} taken today.\`}
            </p>
          </div>

          <Box
            doses={doses}
            openSlot={openSlot}
            onOpenSlot={setOpenSlot}
            onOpenDose={setOpenDose}
            onMove={move}
          />

          <section style={{marginTop: 22}}>
            <div {...stylex.props(s.between)}>
              <Heading level={2} xstyle={shell.h2}>
                {slot.name}
              </Heading>
              <span {...stylex.props(shell.note, shell.num)}>{slot.time}</span>
            </div>
            {here.length === 0 && (
              <p {...stylex.props(shell.note)} style={{paddingBlock: 16}}>
                Empty. Drag a pill in to add it here.
              </p>
            )}
            <ul {...stylex.props(shell.list)}>
              {here.map(each => (
                <li key={each.id} {...stylex.props(s.dose)}>
                  <button type="button" onClick={() => setOpenDose(each.id)} {...stylex.props(shell.tap, s.doseOpen)}>
                    <Pill med={each.med} size={44} isTaken={each.isTaken} />
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(shell.strong, shell.clip)}>
                        {MEDS[each.med].name}, {MEDS[each.med].dose}
                      </span>
                      <span {...stylex.props(shell.note, shell.clip)}>{MEDS[each.med].how}</span>
                    </span>
                  </button>
                  <span
                    onClick={event => {
                      if (event.target === event.currentTarget) take([each.id], !each.isTaken);
                    }}
                    {...stylex.props(s.check)}>
                    <CheckboxInput
                      label={\`\${MEDS[each.med].name} taken\`}
                      isLabelHidden
                      value={each.isTaken}
                      onChange={isTaken => take([each.id], isTaken)}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section {...stylex.props(shell.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Keep apart
            </Heading>
            <ul {...stylex.props(shell.list)}>
              {PAIRS.map(pair => {
                const a = doses.find(each => each.med === pair.a)!;
                const b = doses.find(each => each.med === pair.b)!;
                const minutes = Math.abs(slotOf(a.slot).at - slotOf(b.slot).at);
                return (
                  <li key={pair.a + pair.b} {...stylex.props(s.pair)}>
                    <span {...stylex.props(s.two)}>
                      <Pill med={pair.a} size={38} />
                      <span {...stylex.props(s.second)}>
                        <Pill med={pair.b} size={38} />
                      </span>
                    </span>
                    <span {...stylex.props(shell.grow)}>
                      <span {...stylex.props(shell.strong, shell.clip)}>
                        {MEDS[pair.a].name} and {lower(pair.b)}
                      </span>
                      <span {...stylex.props(minutes === 0 ? s.bad : s.good)}>
                        {minutes === 0 ? \`Together at \${slotOf(a.slot).name.toLowerCase()}\` : gap(minutes)}
                      </span>
                      <span {...stylex.props(shell.note)} style={{display: 'block'}}>
                        {pair.why}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p {...stylex.props(shell.note)} style={{marginTop: 14}}>
              Not sure? Ask your pharmacist before you change a prescription.
            </p>
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <UndoNote note={note} onClose={() => setNote(null)} />
          {clash && fix ? (
            <Button
              label={\`Move \${lower(clash.a.med)} to \${slotOf(fix).name.toLowerCase()}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => move(clash.a, fix, false)}
            />
          ) : (
            <Button
              label={
                due.length > 0
                  ? \`Take \${due.length === 1 ? lower(due[0].med) : \`these \${due.length}\`} now\`
                  : next
                    ? \`Next, \${nextCount} at \${next.time.replace(':00', '')}\`
                    : 'Done for today'
              }
              variant="primary"
              width="100%"
              isDisabled={due.length === 0}
              xstyle={shell.cta}
              onClick={() => take(due.map(each => each.id), true)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={dose !== undefined}
        onOpenChange={isOpen => {
          if (!isOpen) setOpenDose(null);
        }}
        label={dose ? MEDS[dose.med].name : 'Pill'}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {dose && (
          <div {...stylex.props(shell.sheetBody)}>
            <div {...stylex.props(shell.row)}>
              <Pill med={dose.med} size={72} />
              <span {...stylex.props(shell.grow)}>
                <Heading level={2} xstyle={shell.title}>
                  {MEDS[dose.med].name}
                </Heading>
                <span {...stylex.props(shell.note, shell.num)}>
                  {MEDS[dose.med].dose} for {MEDS[dose.med].why.toLowerCase()}. {MEDS[dose.med].left} left.
                </span>
              </span>
            </div>
            <div role="radiogroup" aria-label="When to take it" {...stylex.props(s.moves)}>
              {SLOTS.map(each => {
                const isHere = each.id === dose.slot;
                const bad = clashesIn(
                  doses.map(item => (item.id === dose.id ? {...item, slot: each.id} : item)),
                  each.id,
                ).find(item => item.a.id === dose.id || item.b.id === dose.id);
                const other = bad && (bad.a.id === dose.id ? bad.b.med : bad.a.med);
                return (
                  <button
                    key={each.id}
                    type="button"
                    role="radio"
                    aria-checked={isHere}
                    disabled={dose.isTaken}
                    onClick={() => {
                      if (!isHere) move(dose, each.id);
                      setOpenDose(null);
                    }}
                    {...stylex.props(shell.tap, s.move, isHere && s.moveOn)}>
                    <span {...stylex.props(shell.strong)}>{each.name}</span>
                    <span {...stylex.props(other ? s.bad : shell.note)}>
                      {other ? \`Clashes with \${lower(other)}\` : each.time}
                    </span>
                    <span style={{color: 'var(--color-accent)'}}>
                      {isHere && <Icon icon={CheckIcon} size="md" color="inherit" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <Button
              label={dose.isTaken ? 'I didn’t take it' : 'I took it'}
              variant={dose.isTaken ? 'secondary' : 'primary'}
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                take([dose.id], !dose.isTaken);
                setOpenDose(null);
              }}
            />
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};