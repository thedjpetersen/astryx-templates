var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Milemark: hours and miles for someone who is paid for both.
 *
 * Frame: header with the week's pay | seven days | that day's pay | the day as a
 * road, top to bottom | dock with the next thing to log.
 *
 * The road is the timesheet. A minute is always the same length, so a long job is
 * a long stretch. Work is a yellow block, driving is open road, and the van is
 * parked at the end of the day so far. Drag it to change when you stopped.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, road-sign yellow with black on it. Asphalt
 * stays dark in both schemes.
 *
 * Fixture policy: fixed at 3:45 PM on Thursday, July 2. No clock is read. Pay is
 * counted in whole cents: 40 a minute, 60 a mile.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= DATA =============

const CENTS_PER_MINUTE = 40;
const CENTS_PER_MILE = 60;
const ODOMETER = 48255.0;

type Leg =
  | {kind: 'job'; from: number; to: number; name: string; place: string}
  | {kind: 'drive'; from: number; to: number; miles: number; name: string};
type Day = {name: string; date: string; legs: Leg[]};

const at = (hour: number, minute = 0) => hour * 60 + minute;

const DAYS: Day[] = [
  {
    name: 'Monday',
    date: 'June 29',
    legs: [
      {kind: 'drive', from: at(7, 15), to: at(8), miles: 21.6, name: 'To Weir Lane'},
      {kind: 'job', from: at(8), to: at(12), name: 'Deck framing', place: '9 Weir Lane'},
      {kind: 'drive', from: at(12), to: at(12, 45), miles: 6.4, name: 'To the lumber yard'},
      {kind: 'job', from: at(12, 45), to: at(14, 45), name: 'Deck boards', place: '9 Weir Lane'},
      {kind: 'drive', from: at(14, 45), to: at(15, 25), miles: 14.5, name: 'Home'},
    ],
  },
  {
    name: 'Tuesday',
    date: 'June 30',
    legs: [
      {kind: 'drive', from: at(8), to: at(8, 40), miles: 19.0, name: 'To Weir Lane'},
      {kind: 'job', from: at(8, 40), to: at(14, 10), name: 'Deck railing', place: '9 Weir Lane'},
      {kind: 'drive', from: at(14, 10), to: at(14, 50), miles: 19.0, name: 'Home'},
    ],
  },
  {name: 'Wednesday', date: 'July 1', legs: []},
  {
    name: 'Thursday',
    date: 'July 2',
    legs: [
      {kind: 'drive', from: at(8, 20), to: at(9), miles: 14.2, name: 'To Alder Street'},
      {kind: 'job', from: at(9), to: at(12), name: 'Kitchen cabinets', place: '212 Alder Street'},
      {kind: 'drive', from: at(12), to: at(13), miles: 10.3, name: 'With lunch'},
      {kind: 'job', from: at(13), to: at(15, 45), name: 'Bathroom tile', place: '40 Quarry Road'},
    ],
  },
  {name: 'Friday', date: 'July 3', legs: []},
  {name: 'Saturday', date: 'July 4', legs: []},
  {name: 'Sunday', date: 'July 5', legs: []},
];
const TODAY = 3;
const STARTED = at(13);
const EARLIEST = STARTED + 60;
const LATEST = at(19);
const HOME_MINUTES = 30;

function centsFor(legs: Leg[]): number {
  return legs.reduce(
    (sum, leg) =>
      sum + (leg.kind === 'job' ? (leg.to - leg.from) * CENTS_PER_MINUTE : Math.round(leg.miles * CENTS_PER_MILE)),
    0,
  );
}

function minutesFor(legs: Leg[]): number {
  return legs.reduce((sum, leg) => sum + (leg.kind === 'job' ? leg.to - leg.from : 0), 0);
}

function milesFor(legs: Leg[]): number {
  return legs.reduce((sum, leg) => sum + (leg.kind === 'drive' ? leg.miles : 0), 0);
}

function money(cents: number): string {
  return \`$\${(cents / 100).toFixed(2)}\`;
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return \`\${((hour + 11) % 12) + 1}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && \`\${hours}h\`, (rest > 0 || hours === 0) && \`\${rest}m\`].filter(Boolean).join(' ');
}

// ============= NOTICE =============

type Note = {id: number; text: string; undo?: () => void};

/** What just happened, with a way back. Sits above the dock and leaves on its own. */
function Notice({note, onClose}: {note: Note | null; onClose: () => void}) {
  const id = note?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div role="status" {...stylex.props(shell.noticeArea)}>
      {note && (
        <div key={note.id} {...stylex.props(shell.notice)}>
          <span {...stylex.props(shell.grow)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, shell.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= ROAD =============

const SCALE = 0.98;
const LANE = 88;
const PAD = 14;
/** Far below any phone. The road is cut off by the page, never by its own end. */
const ROAD_END = 3000;

function Van() {
  return (
    <svg width="34" height="60" viewBox="0 0 34 60" aria-hidden="true">
      <rect x="1" y="3" width="32" height="55" rx="8" fill="#000" opacity="0.35" />
      <rect x="2" y="1" width="30" height="55" rx="7" fill="#FFFFFF" />
      <path d="M5 38H29L27 47Q17 50 7 47Z" fill="#2A3340" />
      <path d="M7 6H27V9H7Z" fill="#C8CED6" />
      <path d="M8 14H26M8 20H26M8 26H26M8 32H26" stroke="#D5DAE0" strokeWidth="1.4" />
      <path d="M5 53H10M24 53H29" stroke="#FFC61A" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M0 42H3M31 42H34" stroke="#2A3340" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** One day, a fixed length per minute. \`onStop\` makes the van movable. */
function Road({legs, onStop}: {legs: Leg[]; onStop?: (minutes: number) => void}) {
  const box = useRef<HTMLDivElement>(null);
  const start = legs[0].from;
  const end = legs[legs.length - 1].to;
  const y = (minutes: number) => PAD + (minutes - start) * SCALE;
  const height = y(end) + (onStop ? 96 : 60);
  const road = legs
    .map((leg, i) => {
      const [a, b] = [y(leg.from), y(leg.to)];
      const move = i === 0 ? \`M\${LANE} \${a - PAD}V\${a}\` : '';
      if (leg.kind === 'job') return \`\${move}V\${b}\`;
      const reach = (b - a) * 0.42;
      const sway = (b - a) * 0.36;
      return \`\${move}C\${LANE + sway} \${a + reach} \${LANE - sway} \${b - reach} \${LANE} \${b}\`;
    })
    .join('');
  const last = legs[legs.length - 1];

  return (
    <div ref={box} {...stylex.props(s.road)} style={{minHeight: height}}>
      <svg width="140" height="100%" aria-hidden="true" {...stylex.props(s.roadArt)}>
        <g fill="none">
          <path d={\`\${road}V\${ROAD_END}\`} stroke="var(--verge)" strokeWidth="46" />
          <path d={\`\${road}V\${ROAD_END}\`} stroke="#343A42" strokeWidth="38" />
          <path d={\`\${road}V\${ROAD_END}\`} stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="33" />
          <path d={\`\${road}V\${ROAD_END}\`} stroke="#343A42" strokeWidth="30" />
          <path d={\`\${road}V\${ROAD_END}\`} stroke="#FFC61A" strokeWidth="2.6" strokeDasharray="9 9" />
        </g>
        {legs.map(leg =>
          leg.kind === 'job' ? (
            <g key={leg.from}>
              <rect
                x={LANE - 23}
                y={y(leg.from) + 2}
                width="46"
                height={(leg.to - leg.from) * SCALE - 4}
                rx="12"
                fill="#FFC61A"
              />
              {Array.from({length: Math.ceil((leg.to - leg.from) / 60) - 1}, (_, hour) => (
                <path
                  key={hour}
                  d={\`M\${LANE + 11} \${y(leg.from + (hour + 1) * 60)}H\${LANE + 23}\`}
                  stroke="#1A1400"
                  strokeOpacity="0.45"
                  strokeWidth="1.6"
                />
              ))}
              <text x={LANE} y={y(leg.from) + 26} textAnchor="middle" {...stylex.props(s.blockText)}>
                {span(leg.to - leg.from).split(' ')[0]}
              </text>
              {(leg.to - leg.from) % 60 > 0 && (
                <text x={LANE} y={y(leg.from) + 43} textAnchor="middle" {...stylex.props(s.blockText)}>
                  {(leg.to - leg.from) % 60}m
                </text>
              )}
            </g>
          ) : null,
        )}
      </svg>

      {legs.map(leg => (
        <div key={\`\${leg.kind}-\${leg.from}\`}>
          <span {...stylex.props(s.time)} style={{insetBlockStart: y(leg.from) - (leg === legs[0] ? 9 : 10)}}>
            {clock(leg.from)}
          </span>
          <div
            {...stylex.props(s.leg)}
            style={{
              insetBlockStart: leg.kind === 'job' ? y(leg.from) + 4 : (y(leg.from) + y(leg.to)) / 2 - 11,
            }}>
            <div {...stylex.props(shell.grow)}>
              {leg.kind === 'job' ? (
                <>
                  <div {...stylex.props(shell.strong, shell.clip)}>{leg.name}</div>
                  <div {...stylex.props(shell.note, shell.clip)}>{leg.place}</div>
                </>
              ) : (
                <div {...stylex.props(s.drive, shell.clip)}>
                  {leg.miles.toFixed(1)} mi <span {...stylex.props(s.quiet)}>{leg.name}</span>
                </div>
              )}
            </div>
            <span {...stylex.props(leg.kind === 'job' ? s.pay : s.paySmall)}>{money(centsFor([leg]))}</span>
          </div>
        </div>
      ))}

      <span {...stylex.props(s.time, onStop && s.timeNow)} style={{insetBlockStart: y(last.to) - (onStop ? 14 : 10)}}>
        {clock(last.to)}
      </span>
      {onStop ? (
        <>
          <button
            type="button"
            role="slider"
            aria-label="When you stopped"
            aria-orientation="vertical"
            aria-valuemin={EARLIEST}
            aria-valuemax={LATEST}
            aria-valuenow={last.to}
            aria-valuetext={\`\${clock(last.to)} PM\`}
            onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={event => {
              if (event.buttons === 0 || !box.current) return;
              const top = event.clientY - box.current.getBoundingClientRect().top - 22;
              onStop(start + (top - PAD) / SCALE);
            }}
            onKeyDown={event => {
              const step = {ArrowDown: 15, ArrowRight: 15, ArrowUp: -15, ArrowLeft: -15}[event.key];
              if (!step) return;
              event.preventDefault();
              onStop(last.to + step);
            }}
            {...stylex.props(shell.tap, s.van)}
            style={{insetBlockStart: y(last.to) - 8}}>
            <Van />
          </button>
          <div {...stylex.props(s.stop)} style={{insetBlockStart: y(last.to) - 2}}>
            <IconButton
              label="15 minutes less"
              variant="secondary"
              icon={<Icon icon={MinusIcon} size="sm" />}
              isDisabled={last.to <= EARLIEST}
              onClick={() => onStop(last.to - 15)}
              xstyle={shell.round}
            />
            <IconButton
              label="15 minutes more"
              variant="secondary"
              icon={<Icon icon={PlusIcon} size="sm" />}
              isDisabled={last.to >= LATEST}
              onClick={() => onStop(last.to + 15)}
              xstyle={shell.round}
            />
            <span {...stylex.props(shell.note)}>Still here</span>
          </div>
        </>
      ) : (
        <span aria-hidden="true" {...stylex.props(s.van)} style={{insetBlockStart: y(last.to) - 8}}>
          <Van />
        </span>
      )}
    </div>
  );
}

// ============= ODOMETER =============

function Odometer({value, onChange}: {value: number; onChange: (value: number) => void}) {
  const tenths = Math.round(value * 10);
  const digits = String(tenths).padStart(7, '0').split('').map(Number);
  return (
    <div role="group" aria-label={\`Odometer, \${value.toFixed(1)} miles\`} {...stylex.props(s.odometer)}>
      {digits.map((digit, i) => {
        const worth = Math.pow(10, 6 - i);
        const canTurn = i >= 4;
        const isTenth = i === 6;
        const name = isTenth ? 'a tenth' : i === 5 ? '1 mile' : '10 miles';
        return (
          <div key={i} {...stylex.props(s.wheel)}>
            {canTurn && (
              <button
                type="button"
                aria-label={\`Add \${name}\`}
                onClick={() => onChange((tenths + worth) / 10)}
                {...stylex.props(shell.tap, s.turn)}>
                <Icon icon={ChevronUpIcon} size="md" />
              </button>
            )}
            <span {...stylex.props(s.window, isTenth && s.windowTenth, !canTurn && s.windowFixed)}>
              <span {...stylex.props(s.strip)} style={{transform: \`translateY(\${-digit * 10}%)\`}}>
                {Array.from({length: 10}, (_, n) => (
                  <span key={n} {...stylex.props(s.digit)}>
                    {n}
                  </span>
                ))}
              </span>
            </span>
            {canTurn && (
              <button
                type="button"
                aria-label={\`Take off \${name}\`}
                disabled={tenths - worth <= ODOMETER * 10}
                onClick={() => onChange((tenths - worth) / 10)}
                {...stylex.props(shell.tap, s.turn)}>
                <Icon icon={ChevronDownIcon} size="md" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #121417)',
  '--color-background-body': 'light-dark(#EEF0F2, #08090B)',
  '--color-background-muted': 'light-dark(rgba(20,30,40,.06), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#FFC61A, #FFC61A)',
  '--color-text-accent': 'light-dark(#7A5600, #FFD250)',
  '--color-on-accent': 'light-dark(#1A1400, #1A1400)',
  '--color-accent-muted': 'light-dark(#FFF1C4, #3B2F0B)',
  '--verge': 'light-dark(#DDE3E0, #20252A)',
  '--focus': 'light-dark(#1A1400, #FFC61A)',
  '--notice': 'light-dark(#22272E, #F2F4F6)',
  '--notice-text': 'light-dark(#FFFFFF, #14171A)',
} as unknown as CSSProperties;

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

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
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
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
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  noticeArea: {position: 'absolute', insetInline: '12px', insetBlockEnd: 'calc(100% + 10px)', zIndex: 5},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--notice-text)',
    backgroundColor: 'var(--notice)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  undo: {
    flexShrink: 0,
    minWidth: '64px',
    height: '44px',
    borderRadius: '12px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 700,
    color: 'inherit',
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
});

const s = stylex.create({
  week: {paddingInlineEnd: '10px', textAlign: 'end', fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  quiet: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  days: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    flexShrink: 0,
    paddingInline: '12px',
    paddingBlockEnd: '6px',
  },
  day: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '5px',
    height: '78px',
    paddingBlockEnd: '7px',
    borderRadius: '14px',
    fontSize: '13px',
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
    outlineColor: 'var(--focus)',
  },
  dayOn: {backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-primary)', fontWeight: 700},
  dayBar: {
    display: 'grid',
    placeItems: 'center',
    width: '24px',
    borderRadius: '7px',
    color: '#1A1400',
    backgroundColor: '#FFC61A',
    transitionProperty: 'height',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  dayNone: {height: '4px', borderRadius: '2px', backgroundColor: 'var(--color-border-emphasized)'},
  sum: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: '18px',
  },
  pay0: {
    margin: 0,
    fontSize: '48px',
    lineHeight: '52px',
    fontWeight: 700,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
  },
  sums: {textAlign: 'end', paddingBlockEnd: '4px', fontSize: '15px', lineHeight: '21px', fontVariantNumeric: 'tabular-nums'},
  main: {display: 'flex', flexDirection: 'column'},
  road: {position: 'relative', flexGrow: 1},
  roadArt: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0},
  blockText: {fontSize: '15px', fontWeight: 700, fill: '#1A1400'},
  time: {
    position: 'absolute',
    insetInlineStart: '8px',
    width: '44px',
    textAlign: 'end',
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  timeNow: {
    insetInlineStart: '6px',
    width: '48px',
    paddingBlock: '4px',
    borderRadius: '9px',
    textAlign: 'center',
    fontWeight: 700,
    color: 'var(--canvas)',
    backgroundColor: 'var(--color-text-primary)',
  },
  leg: {
    position: 'absolute',
    insetInlineStart: '128px',
    insetInlineEnd: '20px',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
  },
  drive: {fontSize: '14px', lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  pay: {fontSize: '16px', lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  paySmall: {fontSize: '14px', lineHeight: '22px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  van: {
    position: 'absolute',
    insetInlineStart: '64px',
    display: 'grid',
    placeItems: 'center',
    width: '48px',
    height: '68px',
    borderRadius: '14px',
    cursor: 'grab',
    touchAction: 'none',
    outlineColor: 'var(--focus)',
  },
  stop: {
    position: 'absolute',
    insetInlineStart: '128px',
    insetInlineEnd: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  off: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '14px',
    paddingBlockStart: '48px',
    paddingInline: '40px',
    textAlign: 'center',
  },
  odometer: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'},
  wheel: {display: 'flex', flexDirection: 'column', alignItems: 'center', width: '46px'},
  turn: {
    display: 'grid',
    placeItems: 'center',
    width: '46px',
    height: '46px',
    borderRadius: '14px',
    outlineColor: 'var(--focus)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    opacity: {default: 1, ':disabled': 0.3},
  },
  window: {
    display: 'block',
    width: '44px',
    height: '60px',
    overflow: 'hidden',
    borderRadius: '8px',
    color: '#FFFFFF',
    backgroundColor: '#1C2025',
    backgroundImage: 'linear-gradient(#0B0D10, #3A4149 50%, #0B0D10)',
  },
  windowTenth: {color: '#1A1400', backgroundColor: '#FFC61A', backgroundImage: 'linear-gradient(#D49A00, #FFD75C 50%, #D49A00)'},
  windowFixed: {opacity: 0.9},
  strip: {
    display: 'block',
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,1.2,.5,1)',
  },
  digit: {
    display: 'grid',
    placeItems: 'center',
    height: '60px',
    fontSize: '36px',
    lineHeight: '60px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  result: {textAlign: 'center'},
  big: {margin: 0, fontSize: '22px', lineHeight: '28px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  sent: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '50px'},
});

// ============= PAGE =============

export default function MobileHoursMileageLog() {
  const [picked, setPicked] = useState(TODAY);
  const [stopped, setStopped] = useState(at(15, 45));
  const [homeMiles, setHomeMiles] = useState<number | null>(null);
  const [isLogging, setIsLogging] = useState(false);
  const [reading, setReading] = useState(ODOMETER + 9.6);
  const [isSent, setIsSent] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const hush = useCallback(() => setNote(null), []);
  const say = (text: string, undo?: () => void) => setNote({id: ++noteId.current, text, undo});

  const today: Leg[] = DAYS[TODAY].legs.map((leg, i, all) => (i === all.length - 1 ? {...leg, to: stopped} : leg));
  if (homeMiles !== null) {
    today.push({kind: 'drive', from: stopped, to: stopped + HOME_MINUTES, miles: homeMiles, name: 'Home'});
  }
  const days = DAYS.map((day, i) => (i === TODAY ? {...day, legs: today} : day));
  const day = days[picked];
  const all = days.flatMap(each => each.legs);
  const most = Math.max(...days.map(each => centsFor(each.legs)));
  const miles = Math.round((reading - ODOMETER) * 10) / 10;
  const isToday = picked === TODAY;

  const move = (minutes: number) =>
    setStopped(Math.min(LATEST, Math.max(EARLIEST, Math.round(minutes / 15) * 15)));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <rect x="5" y="5" width="20" height="20" rx="4" fill="#FFC61A" stroke="#1A1400" strokeWidth="2" transform="rotate(45 15 15)" />
            <path d="M12 22L13.6 8M18 22L16.4 8" stroke="#1A1400" strokeWidth="2" strokeLinecap="round" />
            <path d="M15 20V17M15 13V11" stroke="#1A1400" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Milemark
          </Heading>
          <span {...stylex.props(s.week)}>
            <span {...stylex.props(s.quiet)}>This week</span> {money(centsFor(all))}
          </span>
        </header>

        <div role="group" aria-label="Day" {...stylex.props(s.days)}>
          {days.map((each, i) => {
            const cents = centsFor(each.legs);
            return (
              <button
                key={each.name}
                type="button"
                aria-pressed={i === picked}
                aria-label={\`\${each.name}, \${cents > 0 ? money(cents) : 'nothing logged'}\`}
                onClick={() => setPicked(i)}
                {...stylex.props(shell.tap, s.day, i === picked && s.dayOn)}>
                <span
                  {...stylex.props(s.dayBar, cents === 0 && s.dayNone)}
                  style={cents > 0 ? {height: 14 + (cents / most) * 26} : undefined}>
                  {isSent && cents > 0 && <Icon icon={CheckIcon} size="xsm" />}
                </span>
                {each.name.slice(0, 3)}
              </button>
            );
          })}
        </div>

        <main {...stylex.props(shell.scroll, s.main)}>
          <div {...stylex.props(s.sum)}>
            <div>
              <Heading level={2} xstyle={shell.strong}>
                {day.name}, {day.date}
              </Heading>
              <p {...stylex.props(s.pay0)}>{money(centsFor(day.legs))}</p>
            </div>
            {day.legs.length > 0 && (
              <div {...stylex.props(s.sums)}>
                {span(minutesFor(day.legs))} <span {...stylex.props(s.quiet)}>worked</span>
                <br />
                {milesFor(day.legs).toFixed(1)} mi <span {...stylex.props(s.quiet)}>driven</span>
              </div>
            )}
          </div>
          {day.legs.length > 0 ? (
            <Road key={picked} legs={day.legs} onStop={isToday && homeMiles === null && !isSent ? move : undefined} />
          ) : (
            <div {...stylex.props(s.off)}>
              <Van />
              <p {...stylex.props(shell.body)}>
                {picked < TODAY ? 'A day off. The van did not move.' : \`Nothing yet. \${day.name} is still ahead.\`}
              </p>
            </div>
          )}
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Notice note={note} onClose={hush} />
          {!isToday ? (
            <Button
              label="Back to today"
              variant="secondary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setPicked(TODAY)}
            />
          ) : isSent ? (
            <div {...stylex.props(s.sent)}>
              <Icon icon={CheckIcon} size="lg" color="success" />
              <div>
                <p {...stylex.props(shell.strong)}>Sent to Halden Builders</p>
                <p {...stylex.props(shell.note)}>
                  {span(minutesFor(all))}, {milesFor(all).toFixed(1)} miles, {money(centsFor(all))}
                </p>
              </div>
            </div>
          ) : homeMiles === null ? (
            <Button
              label="Log the drive home"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                hush();
                setIsLogging(true);
              }}
            />
          ) : (
            <Button
              label={\`Send the week, \${money(centsFor(all))}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                setIsSent(true);
                say('Three days sent for approval.', () => setIsSent(false));
              }}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isLogging}
        onOpenChange={setIsLogging}
        label="Log the drive home"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              What does it say now?
            </Heading>
            <p {...stylex.props(shell.note, shell.num)}>It was 48,255.0 when you got to Quarry Road.</p>
          </div>
          <Odometer value={reading} onChange={setReading} />
          <div aria-live="polite" {...stylex.props(s.result)}>
            <p {...stylex.props(s.big)}>
              {miles.toFixed(1)} miles, {money(Math.round(miles * CENTS_PER_MILE))}
            </p>
            <p {...stylex.props(shell.note)}>
              {miles > 25 ? 'That is a long way home. Check the numbers.' : 'About what this drive usually is.'}
            </p>
          </div>
          <Button
            label="Save the drive"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setIsLogging(false);
              setHomeMiles(miles);
              say(\`Drive saved. Work stopped at \${clock(stopped)}.\`, () => setHomeMiles(null));
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};