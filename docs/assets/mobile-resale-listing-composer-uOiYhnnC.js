var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wornwell — Resale Listing Composer. The garment lies up front with its price on the tag.
 *
 * Frame: 60px header · garment photo with swing tag · photo strip · price scrubber ·
 *   condition and flaws · one action bar that names the next step.
 * Responsive contract: photo is edge to edge on a phone; from 480px a centered 430px column.
 * Container policy: the photo is the surface; everything else is plain sections.
 * Fixture policy: one local photo, cropped closer for each detail, and twelve fixed past sales.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, MouseEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CameraIcon, PlusIcon, XIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--brand': 'light-dark(#9A3B1E, #F2A285)',
  '--wall': 'light-dark(#EDE8DE, #2B2A26)',
  '--sold': 'light-dark(#C9CDD3, #565B63)',
  '--color-accent': 'light-dark(#9A3B1E, #F2A285)',
  '--color-on-accent': 'light-dark(#FFFFFF, #35130A)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

/** What the last twelve like it sold for. Median $45. */
const SOLD = [31, 34, 38, 42, 44, 45, 45, 48, 52, 53, 58, 66];
const LOW = 28;
const HIGH = 70;
const keepAfterFees = (price: number) => price - price * 0.1 - 2;
const daysToSell = (price: number) => Math.max(2, Math.round(2 + (19 * (price - 31)) / 35));

function priceAdvice(price: number): string {
  if (price < 38) return 'Lower than most';
  if (price <= 52) return 'In line with recent sales';
  return 'Higher than most';
}

type View = 'front' | 'collar' | 'buttons' | 'flaw';

interface Shot {
  id: string;
  view: View;
  name: string;
  isTaken: boolean;
}

interface Flaw {
  id: string;
  kind: string;
  x: number;
  y: number;
}

const FLAW_KINDS = ['Moth hole', 'Pilling', 'Stain', 'Loose thread'];
const CONDITIONS = ['Like new', 'Good', 'Worn'];

const SHOTS: Shot[] = [
  {id: 'front', view: 'front', name: 'Front', isTaken: true},
  {id: 'collar', view: 'collar', name: 'Collar', isTaken: true},
  {id: 'f1', view: 'flaw', name: 'Moth hole', isTaken: true},
  {id: 'buttons', view: 'buttons', name: 'Buttons', isTaken: false},
];
const FLAWS: Flaw[] = [{id: 'f1', kind: 'Moth hole', x: 163, y: 214}];

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  footer: {position: 'relative', flexShrink: 0, display: 'flex', gap: '10px', paddingInline: '16px', paddingTop: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  stage: {position: 'relative', flexShrink: 0, aspectRatio: '390 / 296', overflow: 'hidden', backgroundColor: 'var(--wall)'},
  photo: {position: 'absolute', maxWidth: 'none', objectFit: 'cover', userSelect: 'none'},
  flawMark: {position: 'absolute', aspectRatio: '1', transform: 'translate(-50%, -50%)', filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.45))'},
  stageArt: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', ...focus, outlineOffset: '-4px'},
  aim: {cursor: 'crosshair'},
  tagSwing: {transformOrigin: '216px 88px', filter: 'drop-shadow(0 4px 6px rgba(40, 28, 14, 0.34))', transitionProperty: 'transform', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  hint: {position: 'absolute', insetInlineStart: '16px', bottom: '14px', paddingInline: '14px', paddingBlock: '8px', borderRadius: '14px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', fontSize: '15px', fontWeight: 600},
  strip: {display: 'flex', gap: '8px', overflowX: 'auto', paddingInline: '20px', paddingTop: '12px', scrollbarWidth: 'none'},
  shot: {flexShrink: 0, width: '80px'},
  frame: {position: 'relative', display: 'grid', placeItems: 'center', width: '80px', height: '80px', borderRadius: '18px', overflow: 'hidden', backgroundColor: 'var(--wall)'},
  frameOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  frameEmpty: {backgroundColor: 'transparent', color: 'var(--brand)', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--brand)'},
  shotName: {display: 'block', marginTop: '6px', fontSize: '13px', lineHeight: '18px', textAlign: 'center', whiteSpace: 'nowrap'},
  section: {paddingInline: '20px', paddingTop: '20px'},
  row: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px'},
  big: {fontSize: '24px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  scrub: {display: 'block', width: '100%', height: 'auto', cursor: 'ew-resize', touchAction: 'pan-y', userSelect: 'none', ...focus},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '44px', marginBottom: '4px'},
  flawRow: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '56px'},
  pin: {display: 'grid', placeItems: 'center', width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: '15px', fontWeight: 700},
  spacer: {height: '28px'},
  kinds: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  kind: {minHeight: '64px', paddingInline: '18px', borderRadius: '20px', backgroundColor: 'var(--color-background-muted)', fontSize: '17px', fontWeight: 600},
  receipt: {display: 'flex', alignItems: 'center', gap: '16px'},
  receiptArt: {position: 'relative', flexShrink: 0, width: '112px', height: '112px', borderRadius: '24px', overflow: 'hidden', backgroundColor: 'var(--wall)'},
});

// ---------------------------------------------------------------------------
// PHOTO
// ---------------------------------------------------------------------------

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

const OVERSHIRT = photo('catalog/shop-wool-overshirt.webp');

/** What to center on, as shares of the photo, and how close to stand. */
interface Frame {
  x: number;
  y: number;
  zoom: number;
}

const DETAILS: Record<'collar' | 'buttons', Frame> = {
  collar: {x: 0.44, y: 0.24, zoom: 2},
  buttons: {x: 0.82, y: 0.72, zoom: 2.7},
};

function frameFor(shot: Shot, flaws: Flaw[], isSquare: boolean): Frame {
  if (shot.view === 'collar' || shot.view === 'buttons') return DETAILS[shot.view];
  const flaw = flaws.find(f => f.id === shot.id);
  if (shot.view === 'flaw' && flaw) return {x: flaw.x / 390, y: flaw.y / 296, zoom: 2.6};
  return isSquare ? {x: 0.45, y: 0.49, zoom: 1.08} : {x: 0.5, y: 0.5, zoom: 1};
}

/** The defect itself, as it looks from close up. */
function FlawMark({kind}: {kind: string}) {
  return (
    <>
      {kind === 'Moth hole' ? (
        <g transform="translate(13 12) scale(0.74)" style={{filter: 'blur(0.4px)'}}>
          <path d="M43 42c4-5 9-2 12-4 6 1 5 7 8 10 0 6-5 6-7 11-6 4-9-1-14-1-5-4-2-8-4-11 1-3 3-2 5-5Z" fill="#6E8C7A" opacity="0.28" stroke="#6E8C7A" strokeWidth="4" strokeLinejoin="round" />
          <path d="M44 43c4-5 8-1 11-3 5 1 4 7 7 9 0 6-5 5-7 9-5 4-8-1-12-1-5-3-1-7-3-10 1-3 2-1 4-4Z" fill="#0B110E" />
        </g>
      ) : null}
      {kind === 'Stain' ? <path d="M34 38c9-8 28-4 32 7s-8 24-22 20-21-18-10-27Z" fill="#2A1A0C" opacity="0.5" /> : null}
      {kind === 'Loose thread' ? <path d="M30 34c22 2 6 24 20 27s18-18 12 11" fill="none" stroke="#7FA08C" strokeWidth="1.8" strokeLinecap="round" /> : null}
      {kind === 'Pilling'
        ? [[38, 40], [50, 36], [61, 44], [44, 52], [57, 56], [36, 60], [49, 65]].map(([x, y]) => <circle key={\`\${x}-\${y}\`} cx={x} cy={y} r="2.8" fill="#6F8F7C" />)
        : null}
      <circle cx="50" cy="50" r="30" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
    </>
  );
}

/** Every picture is the same photo, seen from nearer or farther. */
function ShotPhoto({shot, flaws, alt = '', isSquare = false}: {shot: Shot; flaws: Flaw[]; alt?: string; isSquare?: boolean}) {
  const {x, y, zoom} = frameFor(shot, flaws, isSquare);
  const width = zoom * (isSquare ? 4 / 3 : 1.012);
  const left = Math.min(0, Math.max(1 - width, 0.5 - x * width));
  const top = Math.min(0, Math.max(1 - zoom, 0.5 - y * zoom));
  return (
    <>
      <img src={OVERSHIRT} alt={alt} draggable={false} {...stylex.props(styles.photo)} style={{left: \`\${left * 100}%\`, top: \`\${top * 100}%\`, width: \`\${width * 100}%\`, height: \`\${zoom * 100}%\`}} />
      {shot.view === 'flaw' ? (
        <svg viewBox="0 0 100 100" aria-hidden="true" {...stylex.props(styles.flawMark)} style={{left: \`\${(left + x * width) * 100}%\`, top: \`\${(top + y * zoom) * 100}%\`, width: isSquare ? '90%' : '42%'}}>
          <FlawMark kind={shot.name} />
        </svg>
      ) : null}
    </>
  );
}

function SwingTag({price}: {price: number}) {
  return (
    <g {...stylex.props(styles.tagSwing)} style={{transform: \`rotate(\${((48 - price) / 42) * 10}deg)\`}}>
      <path d="M216 88c26-20 70-22 104 13" fill="none" stroke="#7A5433" strokeWidth="2" />
      <g transform="translate(8 -22) rotate(7 312 118)">
        <path d="M296 108h34l22 20v72a7 7 0 0 1-7 7h-64a7 7 0 0 1-7-7v-72Z" fill="#FFF9EC" stroke="#D9C49A" strokeWidth="1.5" />
        <circle cx="313" cy="123" r="5" fill="#5B4A38" stroke="#B79B63" strokeWidth="2" />
        <text x="313" y="172" textAnchor="middle" fontSize="33" fontWeight="700" letterSpacing="-1.2" fill="#29211A">
          \${price}
        </text>
        <path d="M288 187h50" stroke="#C9764F" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// PRICE SCRUBBER — twelve past sales as twelve little shirts.
// ---------------------------------------------------------------------------

const priceX = (price: number) => 16 + ((price - LOW) / (HIGH - LOW)) * 318;
const MINI = 'M-6-9-14-5l3 7 4-2v11H7V0l4 2 3-7-8-4C4-6-4-6-6-9Z';

function PriceScrubber({price, onPrice}: {price: number; onPrice: (price: number) => void}) {
  const clamp = (n: number) => Math.max(LOW, Math.min(HIGH, n));
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 350;
    onPrice(clamp(Math.round(LOW + ((x - 16) / 318) * (HIGH - LOW))));
  };
  const onKey = (event: KeyboardEvent) => {
    const next = {ArrowLeft: price - 1, ArrowDown: price - 1, ArrowRight: price + 1, ArrowUp: price + 1, PageDown: price - 5, PageUp: price + 5, Home: LOW, End: HIGH}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onPrice(clamp(next));
  };
  const stacks = SOLD.map((value, i) => ({value, level: SOLD.slice(0, i).filter(v => Math.floor((v - LOW) / 4) === Math.floor((value - LOW) / 4)).length}));
  const x = priceX(price);
  return (
    <svg
      viewBox="0 0 350 124"
      role="slider"
      tabIndex={0}
      aria-label="Price"
      aria-valuemin={LOW}
      aria-valuemax={HIGH}
      aria-valuenow={price}
      aria-valuetext={\`$\${price}, sells in about \${daysToSell(price)} days, you keep $\${keepAfterFees(price).toFixed(2)}\`}
      onKeyDown={onKey}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && move(event)}
      {...stylex.props(styles.scrub)}>
      {stacks.map(({value, level}, i) => {
        const column = LOW + Math.floor((value - LOW) / 4) * 4 + 2;
        const isMatch = Math.abs(column - price) <= 2;
        return <path key={i} d={MINI} transform={\`translate(\${priceX(column)} \${68 - level * 23})\`} fill={isMatch ? 'var(--brand)' : 'var(--sold)'} />;
      })}
      <path d="M16 96H334" stroke="var(--color-border-emphasized)" strokeWidth="6" strokeLinecap="round" />
      <path d={\`M16 96H\${x}\`} stroke="var(--brand)" strokeWidth="6" strokeLinecap="round" />
      <circle cx={x} cy="96" r="15" fill="var(--color-background-surface)" stroke="var(--brand)" strokeWidth="6" />
      {price - LOW > 5 ? (
        <text x="4" y="122" fontSize="13" fill="var(--color-text-secondary)">
          \${LOW}
        </text>
      ) : null}
      {HIGH - price > 5 ? (
        <text x="346" y="122" textAnchor="end" fontSize="13" fill="var(--color-text-secondary)">
          \${HIGH}
        </text>
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileResaleListingComposerTemplate() {
  const [shots, setShots] = useState<Shot[]>(SHOTS);
  const [active, setActive] = useState('front');
  const [flaws, setFlaws] = useState<Flaw[]>(FLAWS);
  const [price, setPrice] = useState(48);
  const [condition, setCondition] = useState('Good');
  const [isAiming, setAiming] = useState(false);
  const [spot, setSpot] = useState<{x: number; y: number} | null>(null);
  const [isListed, setListed] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const scroller = useRef<HTMLDivElement>(null);
  const shot = shots.find(s => s.id === active) ?? shots[0];
  const missing = shots.filter(s => !s.isTaken);

  const takePhoto = (id: string) => {
    setShots(shots.map(s => (s.id === id ? {...s, isTaken: true} : s)));
    setActive(id);
  };
  const startAiming = () => {
    setActive('front');
    setAiming(true);
    scroller.current?.scrollTo({top: 0});
  };
  const aim = (event: MouseEvent<SVGSVGElement>) => {
    if (!isAiming) return;
    const box = event.currentTarget.getBoundingClientRect();
    setSpot({x: ((event.clientX - box.left) / box.width) * 390, y: ((event.clientY - box.top) / box.height) * 296});
    setAiming(false);
  };
  const aimByKey = (event: KeyboardEvent) => {
    if (!isAiming || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    setSpot({x: 195, y: 170});
    setAiming(false);
  };
  const addFlaw = (kind: string) => {
    if (spot === null) return;
    const id = \`f\${shots.length + 1}\`;
    setFlaws([...flaws, {id, kind, ...spot}]);
    setShots([...shots, {id, view: 'flaw', name: kind, isTaken: false}]);
    setSpot(null);
    if (condition === 'Like new') setCondition('Good');
  };
  const removeFlaw = (flaw: Flaw) => {
    const before = {flaws, shots};
    setFlaws(flaws.filter(f => f.id !== flaw.id));
    setShots(shots.filter(s => s.id !== flaw.id));
    if (active === flaw.id) setActive('front');
    setToast({
      text: \`\${flaw.kind} removed\`,
      undo: () => {
        setFlaws(before.flaws);
        setShots(before.shots);
      },
    });
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <div {...stylex.props(styles.grow)}>
            <Heading level={1} style={{fontSize: 20}}>Loden wool overshirt</Heading>
          </div>
          <Button label="Save draft" variant="ghost" style={{height: 44}} onClick={() => setToast({text: 'Draft saved'})} />
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.stage)}>
            <ShotPhoto shot={shot} flaws={flaws} />
            <svg
              viewBox="0 0 390 296"
              role={isAiming ? 'button' : 'img'}
              tabIndex={isAiming ? 0 : undefined}
              aria-label={isAiming ? 'Tap the flaw on the shirt' : shot.view === 'front' ? \`Green wool overshirt, priced at $\${price}\` : \`\${shot.name}, close up\`}
              onClick={aim}
              onKeyDown={aimByKey}
              {...stylex.props(styles.stageArt, isAiming && styles.aim)}>
              {shot.view === 'front'
                ? flaws.map((flaw, i) => (
                    <g key={flaw.id}>
                      <circle cx={flaw.x} cy={flaw.y} r="13" fill="var(--color-accent)" stroke="#FFF9EC" strokeWidth="3" />
                      <text x={flaw.x} y={flaw.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-on-accent)">
                        {i + 1}
                      </text>
                    </g>
                  ))
                : null}
              {shot.view === 'front' && !isAiming ? <SwingTag price={price} /> : null}
            </svg>
            {isAiming ? <span {...stylex.props(styles.hint)}>Tap the spot</span> : null}
          </div>

          <div {...stylex.props(styles.strip)}>
            {shots.map(s => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === active}
                aria-label={s.isTaken ? \`Show \${s.name}\` : \`Take photo of \${s.name}\`}
                {...stylex.props(styles.press, styles.shot)}
                onClick={() => (s.isTaken ? setActive(s.id) : takePhoto(s.id))}>
                <span {...stylex.props(styles.frame, s.id === active && styles.frameOn, !s.isTaken && styles.frameEmpty)}>
                  {s.isTaken ? (
                    <ShotPhoto shot={s} flaws={flaws} isSquare />
                  ) : (
                    <Icon icon={CameraIcon} size="md" />
                  )}
                </span>
                <span {...stylex.props(styles.shotName)}>{s.name}</span>
              </button>
            ))}
          </div>

          <section aria-label="Price" {...stylex.props(styles.section)}>
            <div {...stylex.props(styles.row)}>
              <span {...stylex.props(styles.big)}>Sells in about {daysToSell(price)} days</span>
            </div>
            <div {...stylex.props(styles.row)}>
              <p {...stylex.props(styles.sub)}>{priceAdvice(price)}</p>
              <p {...stylex.props(styles.sub)}>You keep \${keepAfterFees(price).toFixed(2)}</p>
            </div>
            <PriceScrubber price={price} onPrice={setPrice} />
          </section>

          <section {...stylex.props(styles.section)}>
            <Heading level={2} style={{fontSize: 20, marginBottom: 10}}>Condition</Heading>
            <SegmentedControl label="Condition" value={condition} onChange={setCondition} layout="fill" style={{height: 48}}>
              {CONDITIONS.map(name => (
                <SegmentedControlItem key={name} value={name} label={name} style={{height: 42}} />
              ))}
            </SegmentedControl>
          </section>

          <section {...stylex.props(styles.section)}>
            <div {...stylex.props(styles.sectionHead)}>
              <Heading level={2} style={{fontSize: 20}}>Flaws</Heading>
              <Button label="Mark a flaw" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} style={{height: 44}} onClick={startAiming} />
            </div>
            {flaws.length === 0 ? <p {...stylex.props(styles.sub)}>None marked. Buyers return less when you point them out.</p> : null}
            {flaws.map((flaw, i) => (
              <div key={flaw.id} {...stylex.props(styles.flawRow)}>
                <span {...stylex.props(styles.pin)}>{i + 1}</span>
                <span {...stylex.props(styles.title, styles.grow)}>{flaw.kind}</span>
                <IconButton label={\`Remove \${flaw.kind}\`} variant="ghost" icon={<Icon icon={XIcon} size="md" />} style={{width: 44, height: 44}} onClick={() => removeFlaw(flaw)} />
              </div>
            ))}
          </section>
          <div {...stylex.props(styles.spacer)} />
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer {...stylex.props(styles.footer)}>
          {missing.length > 0 ? (
            <Button
              label={\`Take the \${missing[0].name.toLowerCase()} photo\`}
              variant="primary"
              icon={<Icon icon={CameraIcon} size="md" />}
              style={{height: 50, width: '100%', fontSize: 17}}
              onClick={() => takePhoto(missing[0].id)}
            />
          ) : (
            <Button label={isListed ? 'See your listing' : \`List it for $\${price}\`} variant="primary" style={{height: 50, width: '100%', fontSize: 17}} onClick={() => setListed(true)} />
          )}
        </footer>

        <BottomSheet label="What kind of flaw?" isOpen={spot !== null} onOpenChange={() => setSpot(null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>What’s wrong there?</Heading>
            <div {...stylex.props(styles.kinds)}>
              {FLAW_KINDS.map(kind => (
                <button key={kind} type="button" {...stylex.props(styles.press, styles.kind)} onClick={() => addFlaw(kind)}>
                  {kind}
                </button>
              ))}
            </div>
          </div>
        </BottomSheet>

        <BottomSheet label="Your listing" isOpen={isListed} onOpenChange={setListed} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>It’s listed</Heading>
            <div {...stylex.props(styles.receipt)}>
              <span {...stylex.props(styles.receiptArt)}>
                <ShotPhoto shot={SHOTS[0]} flaws={flaws} alt="The green wool overshirt, folded" isSquare />
              </span>
              <div {...stylex.props(styles.grow)}>
                <span {...stylex.props(styles.big)}>\${price}</span>
                <p {...stylex.props(styles.title)}>Loden wool overshirt</p>
                <p {...stylex.props(styles.sub)}>
                  {condition}, {flaws.length === 1 ? '1 flaw shown' : \`\${flaws.length} flaws shown\`}
                </p>
              </div>
            </div>
            <p {...stylex.props(styles.sub)}>We’ll tell you when someone makes an offer. Expect a sale in about {daysToSell(price)} days.</p>
            <Button
              label="Take it down"
              variant="secondary"
              style={{height: 50}}
              onClick={() => {
                setListed(false);
                setToast({text: 'Back to a draft'});
              }}
            />
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};