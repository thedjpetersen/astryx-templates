var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Curbit, Parking Session: how long the car can stay, drawn as a stretch of road
 * you can buy more of.
 *
 * Frame: header (street, help) | the three hours this street allows as a ring of
 * road, with the car on it | quick amounts | the sign and the car | this week's
 * receipts | dock that pays for more time or ends the session.
 *
 * The ring starts when you parked and ends at the limit. Dark road is paid for.
 * Dragging the end of it, or tapping an amount, adds road in yellow and prices it
 * minute by minute across both rates. Paying turns it dark, moves the time to
 * leave and changes today's receipt.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, plus asphalt and road-paint yellow. The street signs keep
 * their real colors in both schemes.
 *
 * Fixture policy: the time is fixed at 2:12 PM. No clock is read.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, ChevronRightIcon, FootprintsIcon, MailIcon, XIcon} from 'lucide-react';

// ============= DATA =============

/** Minutes since noon. */
const PARKED = 75;
const NOW = 132;
const LIMIT = 180;
const WALK = 6;
const USED = NOW - PARKED;

const CARS = [
  {id: 'blue', name: 'Blue Fit', plate: '7KDM214', color: 'var(--car-blue)'},
  {id: 'red', name: 'Red Outback', plate: '8PLR093', color: 'var(--car-red)'},
];

interface Receipt {
  id: number;
  street: string;
  when: string;
  cents: number;
}

const EARLIER: Receipt[] = [
  {id: 3, street: 'Alder Street', when: 'Thursday, 1 hr', cents: 200},
  {id: 2, street: 'Harbor Garage', when: 'Wednesday, 2 hr 5 min', cents: 425},
  {id: 1, street: 'Meridian Avenue', when: 'Tuesday, 1 hr', cents: 200},
];

/** Cents for the first \`minutes\` here: $2 an hour for two hours, then $3. */
function price(minutes: number): number {
  return Math.round((Math.min(minutes, 120) * 200 + Math.max(0, minutes - 120) * 300) / 60);
}

function clock(minutes: number): string {
  return \`\${Math.floor(minutes / 60) || 12}:\${String(minutes % 60).padStart(2, '0')}\`;
}

function money(cents: number): string {
  return \`$\${(cents / 100).toFixed(2)}\`;
}

function long(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && \`\${hours} hr\`, rest && \`\${rest} min\`].filter(Boolean).join(' ') || '0 min';
}

// ============= ROAD RING =============

const R = 118;

/** Minutes since parking to a point on the ring. The top is both start and limit. */
function spot(minutes: number, radius: number): [number, number] {
  const angle = ((minutes / LIMIT) * 360 - 90) * (Math.PI / 180);
  return [170 + Math.cos(angle) * radius, 170 + Math.sin(angle) * radius];
}

function arc(from: number, to: number, radius = R): string {
  if (to - from >= LIMIT) {
    return \`M170 \${170 - radius}A\${radius} \${radius} 0 1 1 169.990 \${170 - radius}\`;
  }
  const [ax, ay] = spot(from, radius);
  const [bx, by] = spot(to, radius);
  return \`M\${ax} \${ay}A\${radius} \${radius} 0 \${to - from > LIMIT / 2 ? 1 : 0} 1 \${bx} \${by}\`;
}

function CarFromAbove({color}: {color: string}) {
  return (
    <g>
      <rect x="-12" y="-21" width="24" height="42" rx="9" fill={color} />
      <path d="M-8.500 -9Q0 -13 8.500 -9L7 -2H-7Z" fill="var(--glass)" />
      <path d="M-7 10H7L8 15Q0 18 -8 15Z" fill="var(--glass)" />
      <path d="M-8 -20.500h5M3 -20.500h5" stroke="#FFF3C4" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function RoadRing({
  paid,
  extra,
  isEnded,
  carColor,
  onExtra,
}: {
  paid: number;
  extra: number;
  isEnded: boolean;
  carColor: string;
  onExtra: (minutes: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const end = paid + extra;
  const canAdd = !isEnded && paid < LIMIT;
  const [hx, hy] = spot(end, R);
  const [cx, cy] = spot(USED, R);

  const drag = (event: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const turn = (Math.atan2(y, x) * 180) / Math.PI + 90;
    let at = Math.round((((turn + 360) % 360) / 360) * LIMIT * 0.2) * 5;
    // Past the top is still the limit, not the start again.
    if (at < USED) at = end > LIMIT / 2 + 20 ? LIMIT : paid;
    onExtra(Math.min(LIMIT, Math.max(paid, at)) - paid);
  };

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={canAdd ? 0 : -1}
      aria-label="Park until"
      aria-disabled={!canAdd}
      aria-valuemin={paid}
      aria-valuemax={LIMIT}
      aria-valuenow={end}
      aria-valuetext={\`\${clock(PARKED + end)} PM\`}
      onPointerDown={event => {
        if (!canAdd) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const away = Math.hypot(
          event.clientX - rect.left - rect.width / 2,
          event.clientY - rect.top - rect.height / 2,
        );
        // The middle stays free for scrolling.
        if (away < rect.width * 0.24) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event);
      }}
      onKeyDown={event => {
        const by = {
          ArrowRight: 5,
          ArrowUp: 5,
          ArrowLeft: -5,
          ArrowDown: -5,
          PageUp: 30,
          PageDown: -30,
        }[event.key];
        if (!by || !canAdd) return;
        event.preventDefault();
        onExtra(Math.min(LIMIT - paid, Math.max(0, extra + by)));
      }}
      {...stylex.props(s.ring)}>
      <svg viewBox="0 0 340 340" aria-hidden="true" {...stylex.props(s.ringArt)}>
        <g fill="none">
          <circle cx="170" cy="170" r={R} stroke="var(--unpaid)" strokeWidth="50" />
          <path d={arc(0, isEnded ? USED : paid)} stroke="var(--asphalt)" strokeWidth="50" />
          {extra > 0 && <path d={arc(paid, end)} stroke="var(--color-accent)" strokeWidth="50" />}
          {extra > 0 && (
            <path
              d={arc(paid, end)}
              stroke="var(--color-on-accent)"
              strokeWidth="3"
              strokeDasharray="9 10"
            />
          )}
          {!isEnded && paid > USED + 9 && (
            <path
              d={arc(USED + 9, paid)}
              stroke="var(--color-accent)"
              strokeWidth="3.500"
              strokeDasharray="9 10"
            />
          )}
        </g>
        {/* The limit. */}
        <path d={\`M170 \${170 - R - 25}v50\`} stroke="var(--limit)" strokeWidth="6" />
        {[45, 105, 165].map(minutes => {
          const [x, y] = spot(minutes, R + 40);
          const [ax, ay] = spot(minutes, R + 25);
          const [bx, by] = spot(minutes, R + 31);
          return (
            <g key={minutes}>
              <path
                d={\`M\${ax} \${ay}L\${bx} \${by}\`}
                stroke="var(--color-text-secondary)"
                strokeWidth="2.500"
                strokeLinecap="round"
              />
              <text x={x} y={y + 5} {...stylex.props(s.hour)}>
                {clock(PARKED + minutes).split(':')[0]}
              </text>
            </g>
          );
        })}
        <g transform={\`translate(\${cx} \${cy}) rotate(\${(USED / LIMIT) * 360 + 90})\`}>
          <CarFromAbove color={carColor} />
        </g>
        {canAdd && (
          <g transform={\`translate(\${hx} \${hy})\`}>
            <circle r="22" fill="var(--canvas)" />
            <circle r="17" fill="var(--color-accent)" />
            <path
              d="M-4.500 -5L-9 0L-4.500 5M4.500 -5L9 0L4.500 5"
              transform={\`rotate(\${(end / LIMIT) * 360})\`}
              fill="none"
              stroke="var(--color-on-accent)"
              strokeWidth="2.800"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

// ============= SIGNS =============

function StreetSign() {
  return (
    <svg viewBox="0 0 84 108" aria-hidden="true" {...stylex.props(s.sign)}>
      <rect
        x="1.500"
        y="1.500"
        width="81"
        height="105"
        rx="8"
        fill="#FFFFFF"
        stroke="#C9CED6"
        strokeWidth="1.500"
      />
      <rect
        x="5.500"
        y="5.500"
        width="73"
        height="97"
        rx="5"
        fill="none"
        stroke="#0B7A45"
        strokeWidth="2.500"
      />
      <g fill="#0B7A45" textAnchor="middle" {...stylex.props(s.signText)}>
        <text x="42" y="42" fontSize="32">
          3HR
        </text>
        <text x="42" y="59" fontSize="12.500">
          PARKING
        </text>
        <text x="42" y="75" fontSize="11">
          8AM–6PM
        </text>
      </g>
      <path
        d="M20 88H64M26 83L20 88L26 93M58 83L64 88L58 93"
        fill="none"
        stroke="#0B7A45"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Plate({text}: {text: string}) {
  return (
    <svg viewBox="0 0 132 62" role="img" aria-label={\`Plate \${text}\`} {...stylex.props(s.plate)}>
      <rect
        x="1"
        y="1"
        width="130"
        height="60"
        rx="9"
        fill="#FFFFFF"
        stroke="#C9CED6"
        strokeWidth="1.500"
      />
      <circle cx="16" cy="10" r="2.500" fill="#C9CED6" />
      <circle cx="116" cy="10" r="2.500" fill="#C9CED6" />
      <text
        x="66"
        y="43"
        fontSize="25"
        fill="#1D2C6B"
        textAnchor="middle"
        {...stylex.props(s.plateText)}>
        {text}
      </text>
    </svg>
  );
}

/** The back of the car, with its plate. */
function CarBehind({text, color}: {text: string; color: string}) {
  return (
    <svg viewBox="0 0 134 108" role="img" aria-label={\`Plate \${text}\`} {...stylex.props(s.behind)}>
      <rect x="13" y="88" width="22" height="19" rx="6" fill="var(--tire)" />
      <rect x="99" y="88" width="22" height="19" rx="6" fill="var(--tire)" />
      <path
        d="M34 8Q67 0 100 8L113 40Q130 44 130 60V88Q130 96 122 96H12Q4 96 4 88V60Q4 44 21 40Z"
        fill={color}
      />
      <path d="M40 14Q67 8 94 14L103 38Q67 33 31 38Z" fill="var(--glass)" />
      <rect x="9" y="48" width="17" height="11" rx="5" fill="#E5392E" />
      <rect x="108" y="48" width="17" height="11" rx="5" fill="#E5392E" />
      <rect x="28.500" y="50" width="77" height="37" rx="6" fill="#FFFFFF" />
      <text
        x="67"
        y="74.500"
        fontSize="15.500"
        fill="#1D2C6B"
        textAnchor="middle"
        {...stylex.props(s.plateText)}>
        {text}
      </text>
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #131416)',
  '--color-background-body': 'light-dark(#ECEDEF, #090A0B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E2023)',
  '--color-accent': 'light-dark(#FFC61A, #FFCB33)',
  '--color-text-accent': 'light-dark(#7A5600, #FFD566)',
  '--color-on-accent': '#231B00',
  '--color-accent-muted': 'light-dark(#FFF3CC, #3A3112)',
  '--toast-text': 'light-dark(#FFFFFF, #17181A)',
  '--asphalt': 'light-dark(#3B3F47, #565C68)',
  '--unpaid': 'light-dark(#E7E9ED, #24272C)',
  '--limit': 'light-dark(#D5362C, #FF6A5E)',
  '--glass': 'light-dark(#22262E, #14161A)',
  '--tire': 'light-dark(#22262E, #0A0B0D)',
  '--car-blue': 'light-dark(#5AA7F0, #7CBCF7)',
  '--car-red': 'light-dark(#EF6A5A, #F58475)',
  '--tile': 'light-dark(#F4F5F7, #1C1E22)',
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
  block: {display: 'block'},
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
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
  ringWrap: {
    position: 'relative',
    maxWidth: '340px',
    marginInline: 'auto',
    marginBlockStart: '2px',
  },
  ring: {
    borderRadius: '50%',
    touchAction: 'none',
    userSelect: 'none',
    cursor: 'grab',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-text-primary)',
  },
  ringArt: {display: 'block', width: '100%'},
  hour: {
    fill: 'var(--color-text-secondary)',
    fontSize: '15px',
    fontWeight: 600,
    textAnchor: 'middle',
  },
  middle: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
    textAlign: 'center',
  },
  left: {
    fontSize: '46px',
    lineHeight: '50px',
    fontWeight: 700,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  leftSmall: {fontSize: '34px', lineHeight: '42px'},
  until: {
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 500,
    color: 'var(--color-text-secondary)',
  },
  walk: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    marginBlock: '6px 18px',
    fontSize: '16px',
    lineHeight: '22px',
  },
  amounts: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px'},
  chip: {
    height: '48px',
    borderRadius: '16px',
    backgroundColor: 'var(--tile)',
    fontSize: '15px',
    fontWeight: 600,
    textAlign: 'center',
    opacity: {default: 1, ':disabled': 0.45},
    cursor: {default: 'pointer', ':disabled': 'default'},
  },
  chipOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  cards: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBlockStart: '24px'},
  card: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '14px',
    minHeight: '190px',
    padding: '16px',
    borderRadius: '24px',
    backgroundColor: 'var(--tile)',
  },
  sign: {display: 'block', width: '78px'},
  signText: {fontWeight: 800, letterSpacing: '-0.02em'},
  behind: {display: 'block', width: '124px'},
  plate: {display: 'block', flexShrink: 0, width: '128px'},
  plateText: {fontWeight: 700, letterSpacing: '0.02em'},
  cardFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px'},
  section: {marginBlockStart: '30px'},
  sectionTop: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'},
  receipt: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '66px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  pay: {display: 'flex', alignItems: 'center', gap: '10px'},
  rate: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '16px',
    paddingBlock: '14px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    fontSize: '16px',
    lineHeight: '22px',
  },
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    width: '100%',
    minHeight: '84px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
});

const QUICK = [
  {label: '+15 min', minutes: 15},
  {label: '+30 min', minutes: 30},
  {label: '+1 hr', minutes: 60},
  {label: \`To \${clock(PARKED + LIMIT)}\`, minutes: LIMIT},
];

// ============= PAGE =============

export default function MobileParkingSession() {
  const [paid, setPaid] = useState(90);
  const [extra, setExtra] = useState(0);
  const [isEnded, setIsEnded] = useState(false);
  const [carId, setCarId] = useState('blue');
  const [sheet, setSheet] = useState<'rules' | 'cars' | 'end' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const car = CARS.find(each => each.id === carId)!;
  const end = paid + extra;
  const left = end - USED;
  const cost = price(end) - price(paid);
  const refund = price(paid) - price(USED);
  const today = price(isEnded ? USED : paid);
  const receipts: Receipt[] = [
    {
      id: 4,
      street: 'Meridian Avenue',
      when: \`Today, \${long(isEnded ? USED : paid)}\`,
      cents: today,
    },
    ...EARLIER,
  ];
  const week = receipts.reduce((sum, each) => sum + each.cents, 0);
  const cheap = Math.max(0, Math.min(end, 120) - paid);
  const dear = extra - cheap;

  const say = (text: string, undo?: () => void) =>
    setToast(now => ({id: (now?.id ?? 0) + 1, text, undo}));
  const add = () => {
    setPaid(end);
    setExtra(0);
    say(\`Paid until \${clock(PARKED + end)}\`);
  };
  const again = () => {
    setIsEnded(false);
    setPaid(90);
    setExtra(0);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <header {...stylex.props(shell.bar)} style={{paddingInline: 0}}>
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="10" fill="var(--color-accent)" />
              <path
                d="M21.500 11.200A7.500 7.500 0 1 0 21.500 20.800"
                fill="none"
                stroke="#231B00"
                strokeWidth="4.500"
                strokeLinecap="round"
              />
            </svg>
            <Heading level={1} xstyle={[shell.brand, shell.grow]}>
              Meridian Avenue
            </Heading>
          </header>

          <div {...stylex.props(s.ringWrap)}>
            <RoadRing
              paid={paid}
              extra={extra}
              isEnded={isEnded}
              carColor={car.color}
              onExtra={setExtra}
            />
            <div {...stylex.props(s.middle)} aria-live="polite">
              {isEnded ? (
                <>
                  <span {...stylex.props(s.left, s.leftSmall)}>Ended</span>
                  <span {...stylex.props(s.until)}>at {clock(NOW)}</span>
                </>
              ) : (
                <>
                  <span {...stylex.props(s.left, left >= 60 && s.leftSmall)}>
                    {left >= 60
                      ? \`\${Math.floor(left / 60)}:\${String(left % 60).padStart(2, '0')}\`
                      : left}
                  </span>
                  <span {...stylex.props(s.until)}>
                    {left >= 60 ? 'hours left' : 'minutes left'}
                  </span>
                  <span {...stylex.props(s.until)}>until {clock(PARKED + end)}</span>
                </>
              )}
            </div>
          </div>

          <p {...stylex.props(s.walk)}>
            {isEnded ? (
              \`You paid \${money(today)} for \${long(USED)}.\`
            ) : (
              <>
                <Icon icon={FootprintsIcon} size="sm" color="secondary" />
                Head back by {clock(PARKED + end - WALK)}, it’s a {WALK} minute walk
              </>
            )}
          </p>

          {!isEnded && (
            <div role="group" aria-label="Add time" {...stylex.props(s.amounts)}>
              {QUICK.map(({label, minutes}) => {
                const most = LIMIT - paid;
                const by = Math.min(minutes, most);
                const isOn = extra > 0 && extra === by && (minutes !== LIMIT) === minutes <= most;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isOn}
                    disabled={most === 0 || (minutes !== LIMIT && minutes > most)}
                    onClick={() => setExtra(isOn ? 0 : by)}
                    {...stylex.props(shell.tap, s.chip, isOn && s.chipOn)}>
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div {...stylex.props(s.cards)}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setSheet('rules')}
              {...stylex.props(shell.tap, s.card)}>
              <StreetSign />
              <span {...stylex.props(s.cardFoot)}>
                <span>
                  <span {...stylex.props(shell.strong, shell.block)}>$2 an hour</span>
                  <span {...stylex.props(shell.note, shell.block)}>$3 after two</span>
                </span>
                <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
              </span>
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setSheet('cars')}
              {...stylex.props(shell.tap, s.card)}>
              <CarBehind text={car.plate} color={car.color} />
              <span {...stylex.props(s.cardFoot)}>
                <span>
                  <span {...stylex.props(shell.strong, shell.block)}>{car.name}</span>
                  <span {...stylex.props(shell.note, shell.block)}>Visa 4417</span>
                </span>
                <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
              </span>
            </button>
          </div>

          <section {...stylex.props(s.section)}>
            <div {...stylex.props(s.sectionTop)}>
              <Heading level={2} xstyle={shell.h2}>
                This week
              </Heading>
              <span {...stylex.props(shell.h2, shell.tabular)}>{money(week)}</span>
            </div>
            {receipts.map(each => (
              <div key={each.id} {...stylex.props(s.receipt)}>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.strong, shell.clip)}>{each.street}</span>
                  <span {...stylex.props(shell.note, shell.clip)}>{each.when}</span>
                </span>
                <span {...stylex.props(shell.strong, shell.tabular)}>{money(each.cents)}</span>
                <IconButton
                  label={\`Email the \${each.street} receipt, \${each.when}\`}
                  variant="ghost"
                  icon={<Icon icon={MailIcon} size="md" />}
                  onClick={() => say('Receipt sent to your email')}
                  xstyle={shell.round}
                />
              </div>
            ))}
          </section>
        </main>

        <div {...stylex.props(shell.dock)}>
          {isEnded ? (
            <Button
              label="Park here again"
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={again}
            />
          ) : extra > 0 ? (
            <div {...stylex.props(s.pay)}>
              <IconButton
                label="Don’t add time"
                variant="ghost"
                icon={<Icon icon={XIcon} size="md" />}
                onClick={() => setExtra(0)}
                xstyle={shell.round}
              />
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong, shell.block, shell.tabular)}>
                  {money(cost)}
                </span>
                <span {...stylex.props(shell.note, shell.block)}>
                  {cheap > 0 && dear > 0
                    ? \`\${cheap} min at $2, \${dear} at $3\`
                    : \`\${long(extra)} at $\${dear > 0 ? 3 : 2}/hr\`}
                </span>
              </span>
              <Button
                label={\`Stay until \${clock(PARKED + end)}\`}
                variant="primary"
                xstyle={shell.cta}
                onClick={add}
              />
            </div>
          ) : (
            <Button
              label="I’m leaving now"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setSheet('end')}
            />
          )}
        </div>
        <Toast message={toast} bottom={94} onClose={() => setToast(null)} />
      </div>

      <BottomSheet
        isOpen={sheet === 'rules'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Parking here"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              Parking here
            </Heading>
            <div {...stylex.props(s.rate)}>
              <span>First two hours</span>
              <strong>$2.00 an hour</strong>
            </div>
            <div {...stylex.props(s.rate)}>
              <span>Third hour</span>
              <strong>$3.00 an hour</strong>
            </div>
            <div {...stylex.props(s.rate)}>
              <span>Longest stay</span>
              <strong>Until {clock(PARKED + LIMIT)} today</strong>
            </div>
            <div {...stylex.props(s.rate)}>
              <span>Evenings and Sundays</span>
              <strong>Free</strong>
            </div>
          </div>
          <p {...stylex.props(shell.body)}>
            Street cleaning is Tuesdays from 6 to 8 AM. Cars left then are towed.
          </p>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'cars'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Which car?"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              Which car?
            </Heading>
            {CARS.map(each => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each.id === carId}
                onClick={() => {
                  setSheet(null);
                  if (each.id === carId) return;
                  setCarId(each.id);
                  say(\`Time moved to \${each.plate}\`, () => setCarId(carId));
                }}
                {...stylex.props(shell.tap, s.option)}>
                <Plate text={each.plate} />
                <span {...stylex.props(shell.strong, shell.grow)}>{each.name}</span>
                {each.id === carId && <Icon icon={CheckIcon} size="md" />}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'end'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Leaving now?"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              You’ll get {money(refund)} back
            </Heading>
            <p {...stylex.props(shell.body)}>
              Your time stops now, so move the car before you end it. You’ll have paid{' '}
              {money(price(USED))} for {long(USED)}.
            </p>
          </div>
          <Button
            label="End parking"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => {
              setSheet(null);
              setExtra(0);
              setIsEnded(true);
              say(\`\${money(refund)} back to Visa 4417\`, () => setIsEnded(false));
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};