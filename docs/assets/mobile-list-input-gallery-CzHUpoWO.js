var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Lists and inputs: the pieces a phone app is built from, all working.
 *
 * Frame: header with the measure button | jump bar | eight specimens, each one a
 * live control from the same farm-box app, with one line on when to use it.
 *
 * Measure mode draws a dimension line beside every row and control. The numbers
 * are read from the page as it stands, so they stay true when a font, a label or
 * the design system changes.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, leaf green for actions, blue only for measure
 * lines. Vegetables are drawings and keep their colors.
 *
 * Fixture policy: fixed produce, growers and searches. No clock is read.
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronRightIcon, EllipsisIcon, MinusIcon, PlusIcon, RulerIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

type Veg = 'carrot' | 'beet' | 'leek' | 'squash' | 'tomato' | 'pea';
type Produce = {id: string; name: string; from: string; veg: Veg; kind: 'Roots' | 'Greens' | 'Fruit'; note: string};

const PRODUCE: Produce[] = [
  {id: 'carrots', name: 'Rainbow carrots', from: 'Low Meadow', veg: 'carrot', kind: 'Roots', note: 'Tops on. Use them within two days.'},
  {id: 'beets', name: 'Candy beets', from: 'Low Meadow', veg: 'beet', kind: 'Roots', note: 'Sweet and striped, good raw.'},
  {id: 'leeks', name: 'Baby leeks', from: 'Hart Farm', veg: 'leek', kind: 'Greens', note: 'Split and rinse, they hold sand.'},
  {id: 'squash', name: 'Pattypan squash', from: 'Old Orchard', veg: 'squash', kind: 'Fruit', note: 'Roast whole, skin and all.'},
  {id: 'tomatoes', name: 'Vine tomatoes', from: 'Glasshouse 9', veg: 'tomato', kind: 'Fruit', note: 'Keep them out of the fridge.'},
  {id: 'peas', name: 'Sugar snap peas', from: 'Hart Farm', veg: 'pea', kind: 'Greens', note: 'Pull the string from the stem end.'},
  {id: 'parsnips', name: 'Young parsnips', from: 'Old Orchard', veg: 'carrot', kind: 'Roots', note: 'No need to peel.'},
  {id: 'chard', name: 'Swiss chard', from: 'Hart Farm', veg: 'leek', kind: 'Greens', note: 'Cook the stems first.'},
  {id: 'plums', name: 'Damson plums', from: 'Old Orchard', veg: 'beet', kind: 'Fruit', note: 'For jam, not for eating raw.'},
];

const GROWERS = [
  'Alder Ridge', 'Amity Acre', 'Birchwood', 'Clover Hill', 'Cooper & Daughters', 'Dunmore', 'Fernbank', 'Glasshouse 9',
  'Hart Farm', 'Hollow Oak', 'Juniper Lane', 'Kestrel Field', 'Low Meadow', 'Millbrook', 'North Fold', 'Old Orchard',
  'Pike Creek', 'Quince House', 'Rook End', 'Saltmarsh', 'Three Ponds', 'Willowbank',
];
const LETTERS = [...new Set(GROWERS.map(name => name[0]))];

const SECTIONS = ['Rows', 'Swipe', 'Expand', 'Index', 'Search', 'Choices', 'Fields', 'Loading'];

const ART: Record<Veg, ReactNode> = {
  carrot: (
    <>
      <path d="M31 15Q28 6 33 2M34 15Q36 5 42 5M29 16Q20 10 19 4" stroke="#4E9A3F" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M24 17Q32 11 40 19Q36 34 14 45Q13 28 24 17Z" fill="#F0822B" />
      <path d="M24 24L30 27M20 32L25 35" stroke="#C85F12" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  beet: (
    <>
      <path d="M24 18Q16 12 17 3Q25 6 25 17ZM26 17Q28 6 37 4Q36 14 27 19Z" fill="#4E9A3F" />
      <circle cx="25" cy="29" r="13" fill="#B3245E" />
      <path d="M22 41L25 48L28 41Z" fill="#B3245E" />
      <path d="M17 26Q25 20 33 26M16 32Q25 27 34 32" stroke="#EFA3BF" strokeWidth="2" fill="none" />
    </>
  ),
  leek: (
    <>
      <path d="M21 26L10 5Q20 8 24 22L27 3Q32 12 28 24L40 9Q40 20 29 28Z" fill="#3F8E46" />
      <path d="M20 24H30L29 45H21Z" fill="#E4EFC9" />
      <path d="M22 45L20 48M25 45V49M28 45L30 48" stroke="#B9A77C" strokeWidth="1.6" />
    </>
  ),
  squash: (
    <>
      <path d="M24 14Q23 7 29 5L31 9Q28 10 28 14Z" fill="#6B8B3A" />
      <path d="M6 27Q10 13 25 13T44 27Q42 33 36 31Q34 38 25 36Q16 38 14 31Q8 33 6 27Z" fill="#F6C02E" />
      <path d="M25 14V34M16 17Q13 24 15 30M34 17Q37 24 35 30" stroke="#D49A0C" strokeWidth="1.8" fill="none" />
    </>
  ),
  tomato: (
    <>
      <circle cx="17" cy="30" r="11" fill="#DE3B2B" />
      <circle cx="34" cy="33" r="10" fill="#EE5340" />
      <path d="M17 20L12 17M17 20L23 18M17 20V12M34 24L29 21M34 24L40 22M34 24L28 10" stroke="#3F8E46" strokeWidth="3" strokeLinecap="round" />
      <path d="M11 27Q12 23 16 23" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>
  ),
  pea: (
    <>
      <path d="M5 30Q22 46 44 14Q30 12 18 20T5 30Z" fill="#4E9A3F" />
      <path d="M10 31Q24 36 39 17" stroke="#2F6D2B" strokeWidth="2" fill="none" />
      {[[17, 28], [25, 25], [32, 20]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4.6" fill="#A6DB6B" />
      ))}
    </>
  ),
};

function Thumb({veg, size}: {veg: Veg; size: number}) {
  return (
    <span aria-hidden="true" {...stylex.props(s.thumb)} style={{width: size, height: size}}>
      <svg viewBox="0 0 50 50" width={size * 0.78} height={size * 0.78}>
        {ART[veg]}
      </svg>
    </span>
  );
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

// ============= MEASURE =============

/** Draws the height of its content in the left margin, read from the page. */
function Measured({isOn, children}: {isOn: boolean; children: ReactNode}) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    if (!box.current || !isOn) return;
    const watcher = new ResizeObserver(entries => setHeight(Math.round(entries[0].contentRect.height)));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [isOn]);
  return (
    <div ref={box} {...stylex.props(s.measured)}>
      {children}
      {isOn && (
        <span aria-hidden="true" {...stylex.props(s.ruler)}>
          <span {...stylex.props(s.rulerText)}>{height}</span>
        </span>
      )}
    </div>
  );
}

function Specimen({name, use, children}: {name: string; use: string; children: ReactNode}) {
  return (
    <section id={\`specimen-\${name}\`} {...stylex.props(s.specimen)}>
      <Heading level={2} xstyle={[shell.section, s.inset]}>
        {name}
      </Heading>
      <p {...stylex.props(shell.note, s.inset, s.use)}>{use}</p>
      {children}
    </section>
  );
}

// ============= SWIPE ROW =============

const REVEAL = 168;

function SwipeRow({item, onSkip, onSwap}: {item: Produce; onSkip: () => void; onSwap: () => void}) {
  const [shift, setShift] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef({x: 0, from: 0});
  return (
    <div {...stylex.props(s.swipe)}>
      <div {...stylex.props(s.swipeActions)} style={{visibility: shift === 0 ? 'hidden' : 'visible'}}>
        <button type="button" onClick={onSwap} {...stylex.props(shell.tap, s.swipeAction)}>
          Swap
        </button>
        <button type="button" onClick={onSkip} {...stylex.props(shell.tap, s.swipeAction, s.swipeSkip)}>
          Remove
        </button>
      </div>
      <div
        onPointerDown={event => {
          drag.current = {x: event.clientX, from: shift};
          setIsDragging(true);
        }}
        onPointerMove={event => {
          if (!isDragging) return;
          const next = drag.current.from + event.clientX - drag.current.x;
          if (Math.abs(next - drag.current.from) > 6) event.currentTarget.setPointerCapture(event.pointerId);
          setShift(Math.min(0, Math.max(-REVEAL - 20, next)));
        }}
        onPointerUp={() => {
          setIsDragging(false);
          setShift(shift < -REVEAL / 2 ? -REVEAL : 0);
        }}
        onPointerCancel={() => {
          setIsDragging(false);
          setShift(0);
        }}
        {...stylex.props(s.row, s.swipeFront, !isDragging && s.swipeRest)}
        style={{transform: \`translateX(\${shift}px)\`}}>
        <Thumb veg={item.veg} size={40} />
        <div {...stylex.props(shell.grow)}>
          <div {...stylex.props(shell.strong)}>{item.name}</div>
          <div {...stylex.props(shell.note)}>{item.from}</div>
        </div>
        <DropdownMenu
          button={{
            label: \`More for \${item.name}\`,
            icon: <Icon icon={EllipsisIcon} size="md" />,
            isIconOnly: true,
            variant: 'ghost',
            xstyle: shell.round,
          }}
          hasChevron={false}
          items={[
            {label: 'Swap', onClick: onSwap},
            {label: 'Remove', onClick: onSkip},
          ]}
        />
      </div>
    </div>
  );
}

// ============= INDEX =============

function GrowerIndex() {
  const list = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const jump = (index: number) => {
    const next = Math.min(LETTERS.length - 1, Math.max(0, index));
    setAt(next);
    const target = list.current?.querySelector<HTMLElement>(\`[data-letter="\${LETTERS[next]}"]\`);
    if (target && list.current) list.current.scrollTop = target.offsetTop;
  };
  const fromPointer = (y: number) => {
    const rect = rail.current?.getBoundingClientRect();
    if (rect) jump(Math.floor(((y - rect.top) / rect.height) * LETTERS.length));
  };
  return (
    <div {...stylex.props(s.index)}>
      <div ref={list} tabIndex={0} aria-label="Growers" role="group" {...stylex.props(s.indexList)}>
        {LETTERS.map(letter => (
          <div key={letter} data-letter={letter}>
            <div {...stylex.props(s.indexLetter)}>{letter}</div>
            {GROWERS.filter(name => name[0] === letter).map(name => (
              <div key={name} {...stylex.props(s.indexRow)}>
                {name}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div
        ref={rail}
        role="slider"
        tabIndex={0}
        aria-label="Jump to a letter"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={LETTERS.length - 1}
        aria-valuenow={at}
        aria-valuetext={LETTERS[at]}
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setIsScrubbing(true);
          fromPointer(event.clientY);
        }}
        onPointerMove={event => isScrubbing && fromPointer(event.clientY)}
        onPointerUp={() => setIsScrubbing(false)}
        onPointerCancel={() => setIsScrubbing(false)}
        onKeyDown={event => {
          const step = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[event.key];
          if (event.key === 'Home') jump(0);
          else if (event.key === 'End') jump(LETTERS.length - 1);
          else if (step) jump(at + step);
          else return;
          event.preventDefault();
        }}
        {...stylex.props(s.rail)}>
        {LETTERS.map((letter, i) => (
          <span key={letter} {...stylex.props(s.railLetter, i === at && s.railOn)}>
            {letter}
          </span>
        ))}
      </div>
      {isScrubbing && (
        <span aria-hidden="true" {...stylex.props(s.bigLetter)}>
          {LETTERS[at]}
        </span>
      )}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#F2F4EE, #0F120C)',
  '--color-background-body': 'light-dark(#E4E8DD, #070905)',
  '--card': 'light-dark(#FFFFFF, #1B2016)',
  '--color-accent': 'light-dark(#3E6B1C, #ACDB7C)',
  '--color-text-accent': 'light-dark(#3E6B1C, #ACDB7C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #13210A)',
  '--color-accent-muted': 'light-dark(#E3EFD6, #2A3B1B)',
  '--thumb': 'light-dark(#F0EBDD, #2C3122)',
  '--measure': 'light-dark(#0B67C2, #6BB8FF)',
  '--measure-wash': 'light-dark(#DCEBFA, #12304D)',
  '--danger': 'light-dark(#C22F2B, #C23A35)',
  '--notice': 'light-dark(#1F2A14, #EEF4E6)',
  '--notice-text': 'light-dark(#FFFFFF, #141B0D)',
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
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {margin: 0, fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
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
  measureOn: {color: 'var(--measure)', backgroundColor: 'var(--measure-wash)'},
  jump: {
    display: 'flex',
    flexShrink: 0,
    gap: '2px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    paddingInline: '10px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  jumpItem: {
    position: 'relative',
    flexShrink: 0,
    height: '46px',
    paddingInline: '12px',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
    outlineOffset: '-3px',
  },
  jumpOn: {
    color: 'var(--color-text-accent)',
    '::after': {
      content: '""',
      position: 'absolute',
      insetInline: '12px',
      insetBlockEnd: 0,
      height: '3px',
      borderRadius: '2px',
      backgroundColor: 'var(--color-accent)',
    },
  },
  body: {
    paddingInlineStart: '16px',
    paddingInlineEnd: '16px',
    paddingBlockEnd: '45vh',
    transitionProperty: 'padding',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  bodyMeasured: {paddingInlineStart: '48px'},
  specimen: {paddingBlockStart: '24px'},
  inset: {paddingInlineStart: '4px'},
  use: {marginBlockStart: '2px', marginBlockEnd: '12px'},
  card: {borderRadius: '18px', backgroundColor: 'var(--card)'},
  cardClip: {overflow: 'clip'},
  gap: {height: '10px'},
  measured: {position: 'relative'},
  ruler: {
    position: 'absolute',
    insetBlock: '1px',
    insetInlineStart: '-14px',
    width: '7px',
    borderBlockWidth: '1.5px',
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--measure)',
    backgroundImage: 'linear-gradient(var(--measure) 0 0)',
    backgroundSize: '1.5px 100%',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    pointerEvents: 'none',
  },
  rulerText: {
    position: 'absolute',
    insetInlineEnd: '10px',
    insetBlockStart: '50%',
    transform: 'translateY(-50%)',
    fontSize: '13px',
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--measure)',
    fontVariantNumeric: 'tabular-nums',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '64px',
    paddingInline: '14px',
    boxSizing: 'border-box',
  },
  rowSmall: {minHeight: '48px'},
  rowTall: {minHeight: '92px'},
  rule: {
    height: '1px',
    marginInlineStart: '14px',
    backgroundColor: 'var(--color-border)',
  },
  thumb: {display: 'grid', placeItems: 'center', flexShrink: 0, borderRadius: '12px', backgroundColor: 'var(--thumb)'},
  end: {display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-text-secondary)', fontSize: '15px'},
  swipe: {position: 'relative', overflow: 'hidden', borderRadius: '18px'},
  swipeActions: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, display: 'flex', width: '168px'},
  swipeAction: {
    flexGrow: 1,
    flexBasis: 0,
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    outlineOffset: '-4px',
  },
  swipeSkip: {color: '#FFFFFF', backgroundColor: 'var(--danger)'},
  swipeFront: {position: 'relative', backgroundColor: 'var(--card)', touchAction: 'pan-y', userSelect: 'none', cursor: 'grab'},
  swipeRest: {
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  chevron: {
    display: 'flex',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  chevronOn: {transform: 'rotate(90deg)'},
  opened: {paddingInline: '14px', paddingBlockEnd: '16px', paddingInlineStart: '66px'},
  index: {position: 'relative', borderRadius: '18px', overflow: 'hidden', backgroundColor: 'var(--card)'},
  indexList: {position: 'relative', height: '264px', overflowY: 'auto', scrollbarWidth: 'none', paddingInlineEnd: '44px', outlineOffset: '-3px'},
  indexLetter: {
    position: 'sticky',
    insetBlockStart: 0,
    paddingInline: '14px',
    paddingBlock: '5px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 700,
    color: 'var(--color-text-accent)',
    backgroundColor: 'var(--card)',
  },
  indexRow: {display: 'flex', alignItems: 'center', height: '46px', paddingInline: '14px', fontSize: '16px'},
  rail: {
    position: 'absolute',
    insetBlock: '6px',
    insetInlineEnd: 0,
    display: 'flex',
    flexDirection: 'column',
    width: '44px',
    borderRadius: '14px',
    cursor: 'pointer',
    touchAction: 'none',
    userSelect: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '-3px',
  },
  railLetter: {
    display: 'grid',
    placeItems: 'center',
    flexGrow: 1,
    fontSize: '12px',
    lineHeight: '12px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  railOn: {color: 'var(--color-text-accent)', fontWeight: 800, fontSize: '14px'},
  bigLetter: {
    position: 'absolute',
    insetInlineEnd: '56px',
    insetBlockStart: 'calc(50% - 34px)',
    display: 'grid',
    placeItems: 'center',
    width: '68px',
    height: '68px',
    borderRadius: '50%',
    fontSize: '32px',
    fontWeight: 700,
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
  },
  chips: {display: 'flex', gap: '8px', paddingBlockStart: '10px', paddingBlockEnd: '10px'},
  chip: {
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 500,
    backgroundColor: {default: 'var(--card)', ':hover': 'var(--color-overlay-hover)'},
  },
  chipOn: {color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', fontWeight: 600},
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlock: '26px',
    paddingInline: '24px',
    textAlign: 'center',
  },
  emptyButton: {height: '44px', marginBlockStart: '12px', paddingInline: '20px'},
  stepper: {display: 'flex', alignItems: 'center', gap: '4px'},
  count: {minWidth: '34px', textAlign: 'center', fontSize: '18px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  fields: {display: 'flex', flexDirection: 'column', gap: '18px'},
  more: {height: '48px', marginBlockStart: '10px', fontSize: '15px'},
  lines: {display: 'flex', flexDirection: 'column', gap: '8px'},
  floor: {position: 'relative', height: '0px', flexShrink: 0},
});

// ============= PAGE =============

export default function MobileListInputGallery() {
  const [isMeasuring, setIsMeasuring] = useState(true);
  const [section, setSection] = useState('Rows');
  const [box, setBox] = useState(PRODUCE.slice(1, 4));
  const [openId, setOpenId] = useState<string | null>('leeks');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<string | null>(null);
  const [isWeekly, setIsWeekly] = useState(true);
  const [eggs, setEggs] = useState(1);
  const [email, setEmail] = useState('dana@lowmeadow');
  const [isChecked, setIsChecked] = useState(true);
  const [words, setWords] = useState('');
  const [shown, setShown] = useState(3);
  const [isLoading, setIsLoading] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const scroller = useRef<HTMLElement>(null);
  const hush = useCallback(() => setNote(null), []);
  const say = (text: string, undo?: () => void) => setNote({id: ++noteId.current, text, undo});

  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => setIsLoading(false), 1600);
    return () => clearTimeout(timer);
  }, [isLoading]);

  const found = PRODUCE.filter(
    item =>
      (kind === null || item.kind === kind) &&
      \`\${item.name} \${item.from}\`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const isEmailOk = /^\\S+@\\S+\\.\\S{2,}$/.test(email);
  const wrap = (children: ReactNode, key?: string) => (
    <Measured key={key} isOn={isMeasuring}>
      {children}
    </Measured>
  );

  const go = (name: string) => {
    setSection(name);
    const target = scroller.current?.querySelector<HTMLElement>(\`#specimen-\${name}\`);
    if (target) scroller.current?.scrollTo({top: target.offsetTop - scroller.current.offsetTop, behavior: 'smooth'});
  };

  const drop = (item: Produce, swap: boolean) => {
    const before = box;
    const other = PRODUCE.find(each => !box.includes(each) && each.id !== 'carrots');
    setBox(box.flatMap(each => (each !== item ? [each] : swap && other ? [other] : [])));
    say(swap && other ? \`\${item.name} swapped for \${other.name.toLowerCase()}.\` : \`\${item.name} removed.\`, () => setBox(before));
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Lists and inputs
          </Heading>
          <IconButton
            label={isMeasuring ? 'Hide measurements' : 'Show measurements'}
            aria-pressed={isMeasuring}
            variant="ghost"
            icon={<Icon icon={RulerIcon} size="md" />}
            onClick={() => setIsMeasuring(!isMeasuring)}
            xstyle={[shell.round, isMeasuring && s.measureOn]}
          />
        </header>
        <nav aria-label="Specimens" {...stylex.props(s.jump)}>
          {SECTIONS.map(name => (
            <button
              key={name}
              type="button"
              aria-current={name === section ? 'true' : undefined}
              onClick={() => go(name)}
              {...stylex.props(shell.tap, s.jumpItem, name === section && s.jumpOn)}>
              {name}
            </button>
          ))}
        </nav>

        <main
          ref={scroller}
          onScroll={event => {
            const main = event.currentTarget;
            const passed = SECTIONS.filter(name => {
              const part = main.querySelector<HTMLElement>(\`#specimen-\${name}\`);
              return part !== null && part.offsetTop - main.offsetTop <= main.scrollTop + 60;
            });
            setSection(passed[passed.length - 1] ?? SECTIONS[0]);
          }}
          {...stylex.props(shell.scroll, s.body, isMeasuring && s.bodyMeasured)}>
          <Specimen name="Rows" use="One line for settings, two for things, three when the detail helps you choose.">
            <div {...stylex.props(s.card)}>
              {wrap(
                <div {...stylex.props(s.row, s.rowSmall)}>
                  <span {...stylex.props(shell.grow)}>Pickup day</span>
                  <span {...stylex.props(s.end)}>
                    Thursday
                    <Icon icon={ChevronRightIcon} size="sm" />
                  </span>
                </div>,
              )}
              <div {...stylex.props(s.rule)} />
              {wrap(
                <div {...stylex.props(s.row)}>
                  <Thumb veg="tomato" size={40} />
                  <div {...stylex.props(shell.grow)}>
                    <div {...stylex.props(shell.strong)}>Vine tomatoes</div>
                    <div {...stylex.props(shell.note)}>Glasshouse 9</div>
                  </div>
                  <span {...stylex.props(s.end)}>2 lb</span>
                </div>,
              )}
              <div {...stylex.props(s.rule)} />
              {wrap(
                <div {...stylex.props(s.row, s.rowTall)}>
                  <Thumb veg="carrot" size={60} />
                  <div {...stylex.props(shell.grow)}>
                    <div {...stylex.props(shell.strong, shell.clip)}>Rainbow carrots</div>
                    <div {...stylex.props(shell.note)}>Low Meadow, picked today</div>
                    <div {...stylex.props(shell.note)}>Use the tops within two days</div>
                  </div>
                </div>,
              )}
            </div>
          </Specimen>

          <Specimen name="Swipe" use="Drag a row left. The menu does the same two things for anyone who cannot swipe.">
            {box.length === 0 ? (
              <div {...stylex.props(s.card, s.empty)}>
                <p {...stylex.props(shell.strong)}>Your box is empty</p>
                <Button
                  label="Put it all back"
                  variant="secondary"
                  xstyle={s.emptyButton}
                  onClick={() => setBox(PRODUCE.slice(1, 4))}
                />
              </div>
            ) : (
              box.map((item, i) => (
                <div key={item.id}>
                  {i > 0 && <div {...stylex.props(s.gap)} />}
                  {wrap(<SwipeRow item={item} onSkip={() => drop(item, false)} onSwap={() => drop(item, true)} />)}
                </div>
              ))
            )}
          </Specimen>

          <Specimen name="Expand" use="One open at a time, so the list never runs away from you.">
            <div {...stylex.props(s.card, s.cardClip)}>
              {PRODUCE.slice(2, 5).map((item, i) => {
                const isOpen = openId === item.id;
                return (
                  <div key={item.id}>
                    {i > 0 && <div {...stylex.props(s.rule)} />}
                    {wrap(
                      <>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenId(isOpen ? null : item.id)}
                          {...stylex.props(shell.tap, s.row)}>
                          <Thumb veg={item.veg} size={40} />
                          <span {...stylex.props(shell.grow, shell.strong)}>{item.name}</span>
                          <span {...stylex.props(s.chevron, isOpen && s.chevronOn)}>
                            <Icon icon={ChevronRightIcon} size="sm" />
                          </span>
                        </button>
                        {isOpen && (
                          <div {...stylex.props(shell.body, s.opened)}>
                            {item.note} Grown at {item.from}.
                          </div>
                        )}
                      </>,
                    )}
                  </div>
                );
              })}
            </div>
          </Specimen>

          <Specimen name="Index" use="For lists past a screen or two. Slide along the letters.">
            {wrap(<GrowerIndex />)}
          </Specimen>

          <Specimen name="Search" use="Filters narrow, words find. When nothing matches, say so and offer the way back.">
            {wrap(
              <TextInput
                label="Search this week's produce"
                isLabelHidden
                placeholder="Search this week"
                startIcon={<Icon icon={SearchIcon} size="sm" />}
                value={query}
                onChange={setQuery}
                hasClear
                controlStyle={{height: 48, fontSize: 16, borderRadius: 24}}
              />,
            )}
            <div role="group" aria-label="Kind" {...stylex.props(s.chips)}>
              {['Roots', 'Greens', 'Fruit'].map(name => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={kind === name}
                  onClick={() => setKind(kind === name ? null : name)}
                  {...stylex.props(shell.tap, s.chip, kind === name && s.chipOn)}>
                  {name}
                </button>
              ))}
            </div>
            <div aria-live="polite" {...stylex.props(s.card)}>
              {found.length === 0 ? (
                <div {...stylex.props(s.empty)}>
                  <p {...stylex.props(shell.strong)}>Nothing like that this week</p>
                  <p {...stylex.props(shell.note)}>
                    We looked for &ldquo;{query}&rdquo;{kind ? \` in \${kind.toLowerCase()}\` : ''}.
                  </p>
                  <Button
                    label="Show everything"
                    variant="secondary"
                    xstyle={s.emptyButton}
                    onClick={() => {
                      setQuery('');
                      setKind(null);
                    }}
                  />
                </div>
              ) : (
                found.slice(0, 4).map((item, i) => (
                  <div key={item.id}>
                    {i > 0 && <div {...stylex.props(s.rule)} />}
                    <div {...stylex.props(s.row)}>
                      <Thumb veg={item.veg} size={40} />
                      <div {...stylex.props(shell.grow)}>
                        <div {...stylex.props(shell.strong)}>{item.name}</div>
                        <div {...stylex.props(shell.note)}>{item.from}</div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Specimen>

          <Specimen name="Choices" use="A switch acts at once. A stepper is for small counts you can reach in a few taps.">
            <div {...stylex.props(s.card)}>
              {wrap(
                <label {...stylex.props(s.row)}>
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong)}>Weekly box</span>
                    <br />
                    <span {...stylex.props(shell.note)}>{isWeekly ? 'Next one is Thursday' : 'Paused'}</span>
                  </span>
                  <Switch label="Weekly box" isLabelHidden value={isWeekly} onChange={setIsWeekly} />
                </label>,
              )}
              <div {...stylex.props(s.rule)} />
              {wrap(
                <div {...stylex.props(s.row)}>
                  <span {...stylex.props(shell.grow)}>
                    <span {...stylex.props(shell.strong)}>Eggs</span>
                    <br />
                    <span {...stylex.props(shell.note)}>{eggs === 0 ? 'None' : \`\${eggs * 6} eggs, $\${eggs * 4}\`}</span>
                  </span>
                  <span {...stylex.props(s.stepper)}>
                    <IconButton
                      label="Fewer eggs"
                      variant="secondary"
                      icon={<Icon icon={MinusIcon} size="sm" />}
                      isDisabled={eggs === 0}
                      onClick={() => setEggs(eggs - 1)}
                      xstyle={shell.round}
                    />
                    <span aria-live="polite" {...stylex.props(s.count)}>
                      {eggs}
                    </span>
                    <IconButton
                      label="More eggs"
                      variant="secondary"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      isDisabled={eggs === 6}
                      onClick={() => setEggs(eggs + 1)}
                      xstyle={shell.round}
                    />
                  </span>
                </div>,
              )}
            </div>
          </Specimen>

          <Specimen name="Fields" use="Check when they leave the field, not while they type. Clear the error the moment it is right.">
            <div {...stylex.props(s.fields)}>
              {wrap(
                <TextInput
                  label="Email for pickup reminders"
                  type="email"
                  value={email}
                  onChange={value => {
                    setEmail(value);
                    setIsChecked(false);
                  }}
                  onBlur={() => setIsChecked(true)}
                  status={isChecked && !isEmailOk ? {type: 'error', message: 'Add the ending, like .com'} : undefined}
                  statusVariant="detached"
                  controlStyle={{height: 48, fontSize: 16}}
                />,
              )}
              {wrap(
                <TextArea
                  label="Note to the growers"
                  placeholder="Gate code, allergies, thanks"
                  rows={3}
                  value={words}
                  onChange={setWords}
                  maxLength={120}
                  controlStyle={{fontSize: 16}}
                />,
              )}
            </div>
          </Specimen>

          <Specimen name="Loading" use="Hold the shape of what is coming. Add more on request, and say when that is all.">
            <div aria-busy={isLoading} {...stylex.props(s.card)}>
              {PRODUCE.slice(0, shown).map((item, i) => (
                <div key={item.id}>
                  {i > 0 && <div {...stylex.props(s.rule)} />}
                  {wrap(
                    isLoading ? (
                      <div {...stylex.props(s.row)}>
                        <Skeleton width={40} height={40} index={i} />
                        <div {...stylex.props(s.lines)}>
                          <Skeleton width={130 + ((i * 37) % 50)} height={14} index={i} />
                          <Skeleton width={84 + ((i * 23) % 40)} height={12} index={i} />
                        </div>
                      </div>
                    ) : (
                      <div {...stylex.props(s.row)}>
                        <Thumb veg={item.veg} size={40} />
                        <div {...stylex.props(shell.grow)}>
                          <div {...stylex.props(shell.strong)}>{item.name}</div>
                          <div {...stylex.props(shell.note)}>{item.from}</div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              ))}
            </div>
            <Button
              label={shown < PRODUCE.length ? 'Show 3 more' : \`That is all \${PRODUCE.length}. Load again\`}
              variant="secondary"
              width="100%"
              xstyle={s.more}
              onClick={() => {
                if (shown < PRODUCE.length) setShown(shown + 3);
                else {
                  setShown(3);
                  setIsLoading(true);
                }
              }}
            />
          </Specimen>
        </main>
        <footer {...stylex.props(s.floor)}>
          <Notice note={note} onClose={hush} />
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};