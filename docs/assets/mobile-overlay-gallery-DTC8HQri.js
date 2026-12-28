var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Astryx Overlay Gallery: eight ways to put something on top of a phone screen,
 * each drawn, explained and there to try.
 *
 * Frame: a gallery (filter | two columns of drawings | the stacking order) and a
 * page per overlay (a small live list | when to use it | how it closes | what to
 * use instead | a dock with the button that opens it).
 *
 * The overlays are the real Astryx ones, not pictures. They act on one shared
 * list of trips, so deleting a trip in the alert leaves two for the next overlay.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered, and sheets keep that width.
 *
 * Color policy: tokens, plus one blue for whatever is on top. In every drawing
 * the screen underneath is gray and the overlay is not.
 *
 * Fixture policy: three trips and fixed copy. The download runs on a short timer
 * that starts when you ask for it.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Popover} from '@astryxdesign/core/Popover';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArchiveIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  EllipsisIcon,
  InfoIcon,
  PinIcon,
  Share2Icon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';

// ============= DATA =============

type OverlayId = 'sheet' | 'menu' | 'alert' | 'toast' | 'banner' | 'popover' | 'cover' | 'progress';
type Kind = 'offers' | 'asks' | 'tells';

interface Overlay {
  id: OverlayId;
  name: string;
  kind: Kind;
  line: string;
  use: string;
  closes: string;
  behind: string;
  instead: {when: string; id: OverlayId};
  action: string;
}

const OVERLAYS: Overlay[] = [
  {
    id: 'sheet',
    name: 'Bottom sheet',
    kind: 'offers',
    line: 'Room to choose, near your thumb',
    use: 'There are several things to do with what you tapped, or a short form to fill in.',
    closes: 'Swipe it down, tap outside, or pick something.',
    behind: 'Dimmed, and waits.',
    instead: {when: 'For two to five short choices', id: 'menu'},
    action: 'Open the sheet',
  },
  {
    id: 'menu',
    name: 'Menu',
    kind: 'offers',
    line: 'A few choices, right by the button',
    use: 'There are two to five short choices, and it helps to see what they belong to.',
    closes: 'Tap outside or pick something.',
    behind: 'Stays in view. The first tap only closes the menu.',
    instead: {when: 'For longer lists or icons with notes', id: 'sheet'},
    action: 'Open the menu',
  },
  {
    id: 'alert',
    name: 'Alert',
    kind: 'asks',
    line: 'Stops everything for one question',
    use: 'Something can’t be undone and people need to stop and decide.',
    closes: 'Only with one of its two buttons.',
    behind: 'Dimmed, and blocked.',
    instead: {when: 'If you can undo it', id: 'toast'},
    action: 'Delete a trip',
  },
  {
    id: 'toast',
    name: 'Toast',
    kind: 'tells',
    line: 'Says it’s done, offers a way back',
    use: 'Something just happened and people may want to take it back.',
    closes: 'By itself after a few seconds.',
    behind: 'Works as usual.',
    instead: {when: 'If it has to stay until it’s fixed', id: 'banner'},
    action: 'Archive a trip',
  },
  {
    id: 'banner',
    name: 'Banner',
    kind: 'tells',
    line: 'Stays until things change',
    use: 'Something affects the whole screen and will for a while, like being offline.',
    closes: 'When the problem is over, or with its close button.',
    behind: 'Moves down to make room. Nothing is covered.',
    instead: {when: 'If it’s over in a moment', id: 'toast'},
    action: 'Go offline',
  },
  {
    id: 'popover',
    name: 'Popover',
    kind: 'tells',
    line: 'Explains the thing it points at',
    use: 'A word or number needs a sentence more than the screen has room for.',
    closes: 'Tap anywhere else.',
    behind: 'Stays in view.',
    instead: {when: 'If it needs more than two sentences', id: 'sheet'},
    action: 'Explain the price',
  },
  {
    id: 'cover',
    name: 'Full screen',
    kind: 'asks',
    line: 'A task with its own start and end',
    use: 'People make or edit something and shouldn’t lose it to a stray tap.',
    closes: 'With Cancel or Add. Swiping does nothing.',
    behind: 'Hidden.',
    instead: {when: 'If it’s one field or two', id: 'sheet'},
    action: 'Add a trip',
  },
  {
    id: 'progress',
    name: 'Progress',
    kind: 'tells',
    line: 'Shows how long is left',
    use: 'People have to wait more than a couple of seconds and can’t go on without it.',
    closes: 'When it’s finished, or with Cancel.',
    behind: 'Dimmed, and waits.',
    instead: {when: 'If they can carry on meanwhile', id: 'banner'},
    action: 'Download maps',
  },
];

const KINDS: {id: Kind | 'all'; name: string}[] = [
  {id: 'all', name: 'All'},
  {id: 'offers', name: 'Offers choices'},
  {id: 'asks', name: 'Needs an answer'},
  {id: 'tells', name: 'Tells you'},
];

/** From the top down. */
const LAYERS: {name: string; note: string; id: OverlayId | null}[] = [
  {name: 'Alert', note: 'Over everything', id: 'alert'},
  {name: 'Toast', note: 'Over sheets, under alerts', id: 'toast'},
  {name: 'Sheet or full screen', note: 'One at a time', id: 'sheet'},
  {name: 'Menu or popover', note: 'Tied to its button', id: 'menu'},
  {name: 'Banner', note: 'Part of the screen', id: 'banner'},
  {name: 'Your screen', note: '', id: null},
];

interface Trip {
  id: number;
  place: string;
  when: string;
  price: string;
  hue: 'a' | 'b' | 'c' | 'd';
  isPinned?: boolean;
}

const TRIPS: Trip[] = [
  {id: 1, place: 'Lisbon', when: 'May 3 to 9', price: '$412', hue: 'a'},
  {id: 2, place: 'Kyoto', when: 'June 14 to 28', price: '$1,190', hue: 'b'},
  {id: 3, place: 'Banff', when: 'August 1 to 6', price: '$286', hue: 'c'},
];

// ============= DRAWINGS =============

const G = 'var(--ghost)';
const T = 'var(--top)';
const I = 'var(--top-ink)';

function Bar({
  x,
  y,
  w,
  h = 6,
  fill = G,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  fill?: string;
}) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />;
}

/** One phone, gray underneath, with the overlay on top in blue. */
function Drawing({id}: {id: OverlayId}) {
  const isDimmed = ['sheet', 'alert', 'progress'].includes(id);
  const down = id === 'banner' ? 26 : 0;
  return (
    <svg viewBox="0 0 160 148" aria-hidden="true" {...stylex.props(s.drawing)}>
      <defs>
        <clipPath id={\`ov-\${id}\`}>
          <rect x="33" y="16" width="94" height="180" rx="14" />
        </clipPath>
      </defs>
      <rect x="30" y="13" width="100" height="186" rx="17" fill="var(--frame)" />
      <g clipPath={\`url(#ov-\${id})\`}>
        <rect x="33" y="16" width="94" height="180" fill="var(--paper)" />
        <Bar x={42} y={26} w={34} h={8} />
        <g transform={\`translate(0 \${down})\`}>
          {[46, 74, 102, 130].map((y, i) => (
            <g key={y}>
              <rect x="42" y={y} width="20" height="20" rx="6" fill={G} />
              <Bar x={68} y={y + 3} w={i % 2 ? 30 : 38} />
              <Bar x={68} y={y + 12} w={i % 2 ? 20 : 24} h={4} />
            </g>
          ))}
        </g>
        {isDimmed && <rect x="33" y="16" width="94" height="180" fill="var(--dim)" />}
        {id === 'sheet' && (
          <>
            <rect x="33" y="76" width="94" height="130" rx="12" fill={T} />
            <Bar x={71} y={81} w={18} h={3} fill={I} />
            {[94, 109, 124, 139].map((y, i) => (
              <g key={y} opacity={i === 3 ? 0.6 : 1}>
                <circle cx="46" cy={y + 3} r="4" fill={I} />
                <Bar x={56} y={y} w={[44, 34, 50, 28][i]} fill={I} />
              </g>
            ))}
          </>
        )}
        {id === 'menu' && (
          <>
            <circle cx="115" cy="56" r="8" fill={T} />
            <path
              d="M111.500 56h.1M115 56h.1M118.500 56h.1"
              stroke={I}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <rect x="66" y="70" width="57" height="56" rx="9" fill={T} />
            <Bar x={74} y={79} w={32} fill={I} />
            <Bar x={74} y={95} w={40} fill={I} />
            <Bar x={74} y={111} w={26} fill={I} />
          </>
        )}
        {id === 'alert' && (
          <>
            <rect x="41" y="56" width="78" height="62" rx="11" fill={T} />
            <Bar x={58} y={67} w={44} h={7} fill={I} />
            <Bar x={52} y={80} w={56} h={4} fill={I} />
            <rect
              x="48"
              y="94"
              width="30"
              height="16"
              rx="8"
              fill="none"
              stroke={I}
              strokeWidth="2"
            />
            <rect x="82" y="93" width="31" height="18" rx="9" fill={I} />
          </>
        )}
        {id === 'toast' && (
          <>
            <rect x="39" y="112" width="82" height="24" rx="10" fill={T} />
            <Bar x={47} y={121} w={34} fill={I} />
            <Bar x={95} y={120} w={18} h={8} fill={I} />
          </>
        )}
        {id === 'banner' && (
          <>
            <rect x="33" y="40" width="94" height="24" fill={T} />
            <circle cx="46" cy="52" r="5" fill={I} />
            <Bar x={56} y={46} w={42} h={5} fill={I} />
            <Bar x={56} y={54} w={28} h={4} fill={I} />
          </>
        )}
        {id === 'popover' && (
          <>
            <circle cx="98" cy="58" r="7" fill={T} />
            <path d="M98 55v.1M98 58v3" stroke={I} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M98 70L105 78H91Z" fill={T} />
            <rect x="50" y="76" width="70" height="42" rx="10" fill={T} />
            <Bar x={59} y={86} w={50} h={5} fill={I} />
            <Bar x={59} y={95} w={44} h={5} fill={I} />
            <Bar x={59} y={104} w={28} h={5} fill={I} />
          </>
        )}
        {id === 'cover' && (
          <>
            <rect x="33" y="16" width="94" height="180" fill={T} />
            <path d="M43 26L49 32M49 26L43 32" stroke={I} strokeWidth="2.4" strokeLinecap="round" />
            <rect x="96" y="22" width="23" height="14" rx="7" fill={I} />
            <Bar x={42} y={50} w={50} h={9} fill={I} />
            <rect
              x="42"
              y="68"
              width="76"
              height="20"
              rx="7"
              fill="none"
              stroke={I}
              strokeWidth="2"
            />
            <rect
              x="42"
              y="96"
              width="76"
              height="60"
              rx="7"
              fill="none"
              stroke={I}
              strokeWidth="2"
            />
          </>
        )}
        {id === 'progress' && (
          <>
            <rect x="45" y="58" width="70" height="58" rx="12" fill={T} />
            <circle
              cx="80"
              cy="81"
              r="12"
              fill="none"
              stroke={I}
              strokeWidth="4.500"
              opacity="0.3"
            />
            <path
              d="M80 69a12 12 0 1 1 -11.400 8.300"
              fill="none"
              stroke={I}
              strokeWidth="4.500"
              strokeLinecap="round"
            />
            <Bar x={62} y={102} w={36} h={5} fill={I} />
          </>
        )}
      </g>
    </svg>
  );
}

function PlaceArt({hue}: {hue: Trip['hue']}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...stylex.props(s.place)}>
      <rect width="48" height="48" fill={\`var(--trip-\${hue})\`} />
      <circle cx={hue === 'b' ? 24 : 35} cy="15" r={hue === 'b' ? 9 : 5} fill="var(--trip-sun)" />
      {hue === 'a' && <path d="M0 34h8V24h9v8h7V20l6-5 6 5v14h12v14H0Z" fill="var(--trip-ink)" />}
      {hue === 'b' && (
        <path
          d="M8 24q16 5 32 0v4H36v20h-4V34H16v14h-4V28H8ZM16 28v3h16v-3Z"
          fill="var(--trip-ink)"
        />
      )}
      {hue === 'c' && <path d="M0 42L14 20l8 10 8-15 18 27v6H0Z" fill="var(--trip-ink)" />}
      {hue === 'd' && <path d="M0 34q8-6 16 0t16 0 16 0v14H0Z" fill="var(--trip-ink)" />}
    </svg>
  );
}

function LayerStack({picked, onPick}: {picked: number; onPick: (i: number) => void}) {
  return (
    <div {...stylex.props(s.stack)}>
      <svg viewBox="0 0 130 336" aria-hidden="true" {...stylex.props(s.stackArt)}>
        {[...LAYERS.keys()].reverse().map(i => {
          const y = 18 + i * 56;
          const isOn = picked === i;
          return (
            <g key={i} transform={\`translate(\${isOn ? 8 : 0} 0)\`} {...stylex.props(s.plate)}>
              <path
                d={\`M61 \${y - 14}L118 \${y + 12}V\${y + 18}L61 \${y + 46}L4 \${y + 18}V\${y + 12}Z\`}
                fill={isOn ? 'var(--top-edge)' : 'var(--plate-edge)'}
              />
              <path
                d={\`M61 \${y - 14}L118 \${y + 12}L61 \${y + 39}L4 \${y + 12}Z\`}
                fill={isOn ? T : 'var(--plate)'}
                stroke={isOn ? T : 'var(--plate-edge)'}
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </svg>
      <ol {...stylex.props(s.layers)}>
        {LAYERS.map(({name, note}, i) => (
          <li key={name} {...stylex.props(s.layerItem)}>
            <button
              type="button"
              aria-pressed={picked === i}
              onClick={() => onPick(i)}
              {...stylex.props(shell.tap, s.layer, picked === i && s.layerOn)}>
              <span {...stylex.props(shell.strong, shell.block)}>{name}</span>
              {note && <span {...stylex.props(shell.note, shell.block)}>{note}</span>}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101218)',
  '--color-background-body': 'light-dark(#E8EBF3, #07080C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1F29)',
  '--color-accent': 'light-dark(#3A4FE0, #A3B0FF)',
  '--color-text-accent': 'light-dark(#3A4FE0, #A3B0FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #10173F)',
  '--color-accent-muted': 'light-dark(#E7EAFD, #262C4D)',
  '--toast-text': 'light-dark(#FFFFFF, #10131C)',
  '--tile': 'light-dark(#EDF0F8, #1A1D27)',
  '--frame': 'light-dark(#C9D0E0, #3A4053)',
  '--paper': 'light-dark(#FFFFFF, #14161E)',
  '--ghost': 'light-dark(#DCE1EC, #333949)',
  '--dim': 'light-dark(rgba(24, 30, 58, 0.34), rgba(0, 0, 0, 0.52))',
  '--top': 'light-dark(#3A4FE0, #8C9CFF)',
  '--top-edge': 'light-dark(#2737A8, #6273DB)',
  '--top-ink': 'light-dark(#FFFFFF, #141B49)',
  '--plate': 'light-dark(#EDF0F8, #252A38)',
  '--plate-edge': 'light-dark(#C9D0E0, #3D4458)',
  '--trip-a': 'light-dark(#FFD9BD, #6B4027)',
  '--trip-b': 'light-dark(#FFD3DA, #6E2F3E)',
  '--trip-c': 'light-dark(#C9E6F2, #26505F)',
  '--trip-d': 'light-dark(#D5E8CF, #35552F)',
  '--trip-sun': 'light-dark(#FFFFFF, #FFE7A8)',
  '--trip-ink': 'light-dark(#3C3A55, #120F1C)',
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
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  brand: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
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
  mid: {height: '44px', fontSize: '15px', fontWeight: 600},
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
  intro: {marginBlock: '6px 16px'},
  filters: {
    display: 'flex',
    gap: '8px',
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlock: '4px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  filter: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--tile)',
    fontSize: '15px',
    fontWeight: 600,
  },
  filterOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: '12px',
    rowGap: '22px',
    marginBlockStart: '16px',
  },
  card: {display: 'flex', flexDirection: 'column', width: '100%', borderRadius: '22px'},
  tile: {
    display: 'block',
    marginBlockEnd: '10px',
    borderRadius: '22px',
    overflow: 'hidden',
    backgroundColor: 'var(--tile)',
  },
  drawing: {display: 'block', width: '100%'},
  section: {marginBlockStart: '40px'},
  stack: {display: 'grid', gridTemplateColumns: '130px 1fr', gap: '8px', marginBlockStart: '10px'},
  stackArt: {display: 'block', width: '130px', height: '336px', overflow: 'visible'},
  plate: {
    transitionProperty: 'transform',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  layers: {margin: 0, padding: 0, listStyleType: 'none'},
  layerItem: {height: '56px'},
  layer: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    width: '100%',
    height: '54px',
    paddingInline: '12px',
    borderRadius: '14px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  layerOn: {color: 'var(--color-text-accent)'},
  stage: {
    position: 'relative',
    marginInline: '-20px',
    paddingInline: '20px',
    paddingBlock: '14px',
    minHeight: '290px',
    backgroundColor: 'var(--tile)',
  },
  stageCard: {
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-surface)',
    overflow: 'hidden',
  },
  trip: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    minHeight: '76px',
    paddingInlineStart: '14px',
    paddingInlineEnd: '6px',
    borderBlockEndWidth: {default: '1px', ':last-child': '0px'},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  place: {
    display: 'block',
    width: '48px',
    height: '48px',
    borderRadius: '14px',
    overflow: 'hidden',
    flexShrink: 0,
  },
  price: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '44px',
    paddingInlineStart: '8px',
    fontSize: '15px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    minHeight: '228px',
  },
  banner: {marginBlockEnd: '12px'},
  facts: {
    margin: 0,
    marginBlockStart: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  term: {fontSize: '14px', lineHeight: '20px', color: 'var(--color-text-secondary)'},
  answer: {margin: 0, fontSize: '17px', lineHeight: '25px', textWrap: 'pretty'},
  instead: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    marginBlockStart: '24px',
    paddingBlock: '10px',
    paddingInlineStart: '10px',
    paddingInlineEnd: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--tile)',
  },
  insteadArt: {flexShrink: 0, width: '88px', height: '76px', overflow: 'hidden'},
  option: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    width: '100%',
    minHeight: '56px',
    fontSize: '17px',
    fontWeight: 500,
    borderRadius: '12px',
  },
  danger: {color: 'var(--color-text-error)'},
  tip: {width: '240px', fontSize: '15px', lineHeight: '22px'},
  cover: {width: '100%', maxWidth: '430px', marginInline: 'auto'},
  coverTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginInline: '-8px',
    marginBlockEnd: '20px',
  },
  waiting: {display: 'flex', flexDirection: 'column', gap: '18px'},
});

// ============= PARTS =============

function Fact({term, children}: {term: string; children: ReactNode}) {
  return (
    <div>
      <dt {...stylex.props(s.term)}>{term}</dt>
      <dd {...stylex.props(s.answer)}>{children}</dd>
    </div>
  );
}

// ============= PAGE =============

export default function MobileOverlayGallery() {
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [layer, setLayer] = useState(0);
  const [pageId, setPageId] = useState<OverlayId | null>(null);
  const [open, setOpen] = useState<OverlayId | null>(null);
  const [trips, setTrips] = useState(TRIPS);
  const [isOffline, setIsOffline] = useState(false);
  const [name, setName] = useState('');
  const [hasTried, setHasTried] = useState(false);
  const [percent, setPercent] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const galleryTop = useRef(0);

  const shown = OVERLAYS.filter(each => kind === 'all' || each.kind === kind);
  const page = OVERLAYS.find(each => each.id === pageId);
  const instead = page && OVERLAYS.find(each => each.id === page.instead.id)!;
  const first = trips[0];

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = pageId ? 0 : galleryTop.current;
  }, [pageId]);

  useEffect(() => {
    if (open !== 'progress') return;
    const timer = setInterval(() => setPercent(now => Math.min(100, now + 4)), 110);
    return () => clearInterval(timer);
  }, [open]);
  useEffect(() => {
    if (percent < 100 || open !== 'progress') return;
    setOpen(null);
    setToast(now => ({id: (now?.id ?? 0) + 1, text: 'Maps are on your phone'}));
  }, [percent, open]);

  const say = (text: string, undo?: () => void) =>
    setToast(now => ({id: (now?.id ?? 0) + 1, text, undo}));
  const remove = (verb: string, canUndo: boolean) => {
    const before = trips;
    if (!first) return;
    setTrips(trips.slice(1));
    say(\`\${first.place} \${verb}\`, canUndo ? () => setTrips(before) : undefined);
  };
  const pin = () => {
    if (!first) return;
    setTrips(
      trips.map(each => (each.id === first.id ? {...each, isPinned: !each.isPinned} : each)),
    );
  };
  const goTo = (id: OverlayId | null) => {
    if (!pageId && scroller.current) galleryTop.current = scroller.current.scrollTop;
    setIsOffline(false);
    setToast(null);
    setPageId(id);
  };
  const act = () => {
    if (!page) return;
    if (page.id === 'toast') remove('archived', true);
    else if (page.id === 'banner') setIsOffline(now => !now);
    else {
      setName('');
      setHasTried(false);
      setPercent(0);
      setOpen(page.id);
    }
  };
  const add = () => {
    setHasTried(true);
    if (!name.trim()) return;
    setTrips([
      {
        id: Math.max(3, ...trips.map(each => each.id)) + 1,
        place: name.trim(),
        when: 'No dates yet',
        price: '',
        hue: 'd',
      },
      ...trips.slice(0, 2),
    ]);
    setOpen(null);
  };
  const close = (isOpen: boolean) => !isOpen && setOpen(null);

  const choices = [
    {label: first?.isPinned ? 'Unpin' : 'Pin to the top', icon: PinIcon, run: pin},
    {label: 'Copy the link', icon: Share2Icon, run: () => say('Link copied')},
    {label: 'Archive', icon: ArchiveIcon, run: () => remove('archived', true)},
  ];

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        {!page && (
          <main ref={scroller} {...stylex.props(shell.scroll)}>
            <div style={{paddingBlockStart: 22}}>
              <Heading level={1} xstyle={shell.h1}>
                Overlays
              </Heading>
              <p {...stylex.props(shell.body, s.intro)}>
                Eight ways to put something on top of a screen. Open one to try it.
              </p>
            </div>
            <div role="group" aria-label="Show" {...stylex.props(s.filters)}>
              {KINDS.map(each => (
                <button
                  key={each.id}
                  type="button"
                  aria-pressed={kind === each.id}
                  onClick={() => setKind(each.id)}
                  {...stylex.props(shell.tap, s.filter, kind === each.id && s.filterOn)}>
                  {each.name}
                </button>
              ))}
            </div>
            <div {...stylex.props(s.grid)}>
              {shown.map(each => (
                <button
                  key={each.id}
                  type="button"
                  onClick={() => goTo(each.id)}
                  {...stylex.props(shell.tap, s.card)}>
                  <span {...stylex.props(s.tile)}>
                    <Drawing id={each.id} />
                  </span>
                  <span {...stylex.props(shell.strong)}>{each.name}</span>
                  <span {...stylex.props(shell.note)}>{each.line}</span>
                </button>
              ))}
            </div>

            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                What goes on top of what
              </Heading>
              <LayerStack picked={layer} onPick={setLayer} />
            </section>
          </main>
        )}

        {page && instead && (
          <>
            <header {...stylex.props(shell.bar)} style={{paddingInlineStart: 8}}>
              <IconButton
                label="All overlays"
                variant="ghost"
                icon={<Icon icon={ChevronLeftIcon} size="lg" />}
                onClick={() => goTo(null)}
                xstyle={shell.round}
              />
              <Heading level={1} xstyle={shell.brand}>
                {page.name}
              </Heading>
            </header>
            <main ref={scroller} {...stylex.props(shell.scroll)}>
              <section aria-label="Try it on this list" {...stylex.props(s.stage)}>
                {isOffline && (
                  <div {...stylex.props(s.banner)}>
                    <Banner
                      status="warning"
                      title="You’re offline"
                      description="Changes save when you’re back."
                      isDismissable
                      onDismiss={() => setIsOffline(false)}
                    />
                  </div>
                )}
                <div {...stylex.props(s.stageCard)}>
                  {trips.map((trip, i) => (
                    <div key={trip.id} {...stylex.props(s.trip)}>
                      <PlaceArt hue={trip.hue} />
                      <span {...stylex.props(shell.grow)}>
                        <span {...stylex.props(shell.row)} style={{gap: 6}}>
                          <span {...stylex.props(shell.strong, shell.clip)}>{trip.place}</span>
                          {trip.isPinned && <Icon icon={PinIcon} size="sm" color="accent" />}
                        </span>
                        <span {...stylex.props(shell.note, shell.clip)}>{trip.when}</span>
                      </span>
                      {page.id === 'popover' && i === 0 && trip.price ? (
                        <Popover
                          label="About this price"
                          placement="below"
                          alignment="end"
                          isOpen={open === 'popover'}
                          onOpenChange={isOpen => setOpen(isOpen ? 'popover' : null)}
                          content={
                            <div {...stylex.props(s.tip)}>
                              The lowest fare we saw in the last hour, with one bag. It can still
                              change until you pay.
                            </div>
                          }>
                          <button type="button" {...stylex.props(shell.tap, s.price)}>
                            {trip.price}
                            <Icon icon={InfoIcon} size="sm" color="accent" />
                            <span style={{width: 8}} />
                          </button>
                        </Popover>
                      ) : (
                        <span {...stylex.props(s.price)}>{trip.price}</span>
                      )}
                      {page.id === 'menu' && i === 0 ? (
                        <DropdownMenu
                          button={{
                            label: \`More for \${trip.place}\`,
                            isIconOnly: true,
                            variant: 'ghost',
                            icon: <Icon icon={EllipsisIcon} size="md" />,
                            xstyle: shell.round,
                          }}
                          hasChevron={false}
                          alignment="end"
                          menuWidth={210}
                          isMenuOpen={open === 'menu'}
                          onOpenChange={isOpen => setOpen(isOpen ? 'menu' : null)}
                          items={choices.map(({label, icon, run}) => ({label, icon, onClick: run}))}
                        />
                      ) : (
                        !(page.id === 'popover' && i === 0) && (
                          <span style={{width: page.id === 'menu' ? 32 : 8}} />
                        )
                      )}
                    </div>
                  ))}
                  {trips.length === 0 && (
                    <div {...stylex.props(s.empty)}>
                      <p {...stylex.props(shell.body)}>No trips left.</p>
                      <Button
                        label="Put them back"
                        xstyle={shell.mid}
                        onClick={() => setTrips(TRIPS)}
                      />
                    </div>
                  )}
                </div>
              </section>

              <dl {...stylex.props(s.facts)}>
                <Fact term="Use it when">{page.use}</Fact>
                <Fact term="How it closes">{page.closes}</Fact>
                <Fact term="The screen behind it">{page.behind}</Fact>
              </dl>
              <button
                type="button"
                onClick={() => goTo(instead.id)}
                {...stylex.props(shell.tap, s.instead)}>
                <span {...stylex.props(s.insteadArt)}>
                  <Drawing id={instead.id} />
                </span>
                <span {...stylex.props(shell.grow)}>
                  <span {...stylex.props(shell.note, shell.block)}>{page.instead.when}</span>
                  <span {...stylex.props(shell.strong, shell.block)}>
                    Use a {instead.name.toLowerCase()}
                  </span>
                </span>
                <Icon icon={ArrowRightIcon} size="md" color="accent" />
              </button>
            </main>
            <div {...stylex.props(shell.dock)}>
              <Button
                label={page.id === 'banner' && isOffline ? 'Go back online' : page.action}
                variant="primary"
                width="100%"
                isDisabled={
                  !first && ['sheet', 'menu', 'alert', 'toast', 'popover'].includes(page.id)
                }
                xstyle={shell.cta}
                onClick={act}
              />
            </div>
          </>
        )}
        <Toast message={toast} bottom={94} onClose={() => setToast(null)} />
      </div>

      <BottomSheet
        isOpen={open === 'sheet'}
        onOpenChange={close}
        label={first?.place ?? 'Trip'}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)} style={{gap: 6}}>
          <Heading level={2} xstyle={shell.h2}>
            {first?.place}
          </Heading>
          <div>
            {choices.map(({label, icon, run}) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setOpen(null);
                  run();
                }}
                {...stylex.props(shell.tap, s.option)}>
                <Icon icon={icon} size="md" />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(null);
                remove('deleted', true);
              }}
              {...stylex.props(shell.tap, s.option, s.danger)}>
              <Icon icon={Trash2Icon} size="md" />
              Delete
            </button>
          </div>
        </div>
      </BottomSheet>

      <AlertDialog
        isOpen={open === 'alert'}
        onOpenChange={close}
        width={330}
        title={\`Delete \${first?.place ?? 'this trip'}?\`}
        description="Its bookings and notes go too. You can’t get them back."
        cancelLabel="Keep it"
        actionLabel="Delete"
        actionVariant="destructive"
        onAction={() => {
          setOpen(null);
          remove('deleted', false);
        }}
      />

      <Dialog
        isOpen={open === 'cover'}
        onOpenChange={close}
        variant="fullscreen"
        purpose="form"
        padding={5}
        aria-label="Add a trip"
        xstyle={s.cover}>
        <form
          onSubmit={event => {
            event.preventDefault();
            add();
          }}>
          <div {...stylex.props(s.coverTop)}>
            <IconButton
              label="Cancel"
              variant="ghost"
              icon={<Icon icon={XIcon} size="lg" />}
              onClick={() => setOpen(null)}
              xstyle={shell.round}
            />
            <Button label="Add" type="submit" variant="primary" xstyle={shell.mid} />
          </div>
          <Heading level={2} xstyle={shell.h1}>
            Where to next?
          </Heading>
          <div style={{marginTop: 20}}>
            <TextInput
              label="Place"
              size="lg"
              placeholder="Oslo"
              value={name}
              onChange={setName}
              status={
                hasTried && !name.trim() ? {type: 'error', message: 'Enter a place'} : undefined
              }
            />
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={open === 'progress'}
        onOpenChange={close}
        purpose="required"
        width={300}
        padding={6}
        aria-label="Downloading maps">
        <div {...stylex.props(s.waiting)}>
          <ProgressBar label="Downloading maps" value={percent} hasValueLabel />
          <Button
            label="Cancel"
            width="100%"
            xstyle={shell.mid}
            onClick={() => {
              setOpen(null);
              say('Download canceled');
            }}
          />
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};