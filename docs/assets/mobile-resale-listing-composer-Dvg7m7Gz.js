var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Wornwell — Resale Listing Composer. The garment hangs up front with its price on the tag.
 *
 * Frame: 60px header · garment photo with swing tag · photo strip · price scrubber ·
 *   condition and flaws · one action bar that names the next step.
 * Responsive contract: photo is edge to edge on a phone; from 480px a centered 430px column.
 * Container policy: the photo is the surface; everything else is plain sections.
 * Fixture policy: one garment drawn in SVG and twelve fixed past sales.
 */

import {useEffect, useState} from 'react';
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
  '--wall': 'light-dark(#EBD8B4, #54452D)',
  '--wall-shade': 'light-dark(#DCC598, #43371F)',
  '--wire': 'light-dark(#3B3F46, #C9B892)',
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

type View = 'front' | 'back' | 'label' | 'flaw';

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
  {id: 'back', view: 'back', name: 'Back', isTaken: true},
  {id: 'f1', view: 'flaw', name: 'Moth hole', isTaken: true},
  {id: 'label', view: 'label', name: 'Label', isTaken: false},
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
  stage: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--wall)'},
  stageArt: {display: 'block', width: '100%', height: 'auto', ...focus, outlineOffset: '-4px'},
  aim: {cursor: 'crosshair'},
  tagSwing: {transformOrigin: '236px 74px', transitionProperty: 'transform', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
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
  receiptArt: {flexShrink: 0, width: '112px', height: '112px', borderRadius: '24px', overflow: 'hidden', backgroundColor: 'var(--wall)'},
});

// ---------------------------------------------------------------------------
// GARMENT ART
// ---------------------------------------------------------------------------

const WOOL = '#5E7450';
const WOOL_DARK = '#46593B';
const WOOL_LIGHT = '#728A62';

function Hanger() {
  return (
    <path d="M195 62V46c0-5 9-6 9-15a10 10 0 0 0-19-4" fill="none" stroke="var(--wire)" strokeWidth="4.5" strokeLinecap="round" />
  );
}

function Shirt({isBack = false}: {isBack?: boolean}) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M128 82C108 88 98 108 92 140L74 232l34 8 26-86Z" fill={WOOL} />
      <path d="M262 82c20 6 30 26 36 58l18 92-34 8-26-86Z" fill={WOOL} />
      <path d="m77 216 35 8-4 17-35-8Z" fill={WOOL_DARK} />
      <path d="m313 216-35 8 4 17 35-8Z" fill={WOOL_DARK} />
      <path d="M160 64 126 82c-4 40 4 76 2 192h134c-2-116 6-152 2-192l-34-18c-12 14-58 14-70 0Z" fill={WOOL} />
      <path d="M134 150c0 38 1 70-1 118M256 150c0 38-1 70 1 118" fill="none" stroke={WOOL_DARK} strokeWidth="2.5" opacity="0.55" />
      {isBack ? (
        <>
          <path d="M128 104c40 12 94 12 134 0" fill="none" stroke={WOOL_DARK} strokeWidth="3" />
          <path d="M195 113v160" stroke={WOOL_DARK} strokeWidth="2.5" strokeDasharray="1 0" opacity="0.6" />
          <path d="M160 64c12 14 58 14 70 0l4 10c-18 16-60 16-78 0Z" fill={WOOL_LIGHT} />
        </>
      ) : (
        <>
          <path d="M172 70h46l-23 20Z" fill="#2B3427" />
          <path d="M183 84h24v190h-24Z" fill={WOOL_LIGHT} />
          {[110, 146, 182, 218, 254].map(y => (
            <circle key={y} cx="195" cy={y} r="4" fill="#33281C" />
          ))}
          {[140, 214].map(x => (
            <g key={x}>
              <path d={\`M\${x} 134h36v36l-18 9-18-9Z\`} fill={WOOL} stroke={WOOL_DARK} strokeWidth="2.5" />
              <path d={\`M\${x - 2} 130h40v13l-20 8-20-8Z\`} fill={WOOL_LIGHT} stroke={WOOL_DARK} strokeWidth="2.5" />
              <circle cx={x + 18} cy="144" r="2.8" fill="#33281C" />
            </g>
          ))}
          <path d="m160 62-12 14 28 26 19-14-20-26Z" fill={WOOL_LIGHT} stroke={WOOL_DARK} strokeWidth="2.5" />
          <path d="m230 62 12 14-28 26-19-14 20-26Z" fill={WOOL_LIGHT} stroke={WOOL_DARK} strokeWidth="2.5" />
        </>
      )}
    </g>
  );
}

function LabelCloseUp() {
  return (
    <g>
      <path d="M0 0h390v300H0Z" fill={WOOL} />
      <path d="M0 0h390v44c-120 44-270 44-390 0Z" fill={WOOL_LIGHT} />
      <rect x="110" y="98" width="170" height="104" rx="4" fill="#F4ECD8" />
      <path d="M118 106h154v88H118Z" fill="none" stroke="#9A3B1E" strokeWidth="2" strokeDasharray="7 5" />
      <text x="195" y="146" textAnchor="middle" fontSize="27" fontWeight="700" fill="#2B2A26">
        Alder
      </text>
      <text x="195" y="174" textAnchor="middle" fontSize="16" fill="#2B2A26">
        Pure wool, M
      </text>
    </g>
  );
}

function FlawCloseUp({kind}: {kind: string}) {
  return (
    <g>
      <path d="M0 0h390v300H0Z" fill={WOOL} />
      {Array.from({length: 14}, (_, i) => (
        <path key={i} d={\`M\${i * 40 - 140} 300 \${i * 40 + 20} 0\`} stroke={WOOL_LIGHT} strokeWidth="9" opacity="0.45" />
      ))}
      {kind === 'Stain' ? <path d="M150 110c30-26 92-12 100 28s-34 72-74 60-60-60-26-88Z" fill="#3B2C1B" opacity="0.55" /> : null}
      {kind === 'Moth hole' ? (
        <path d="M172 128c16-16 44-10 50 10s-6 38-28 38-42-28-22-48Z" fill="#1F241B" stroke={WOOL_LIGHT} strokeWidth="6" strokeDasharray="5 6" />
      ) : null}
      {kind === 'Loose thread' ? <path d="M130 90c60 10 10 70 60 78s60-40 40 40 30 40 40 60" fill="none" stroke="#C6D4B8" strokeWidth="6" strokeLinecap="round" /> : null}
      {kind === 'Pilling'
        ? [[140, 100], [190, 140], [240, 110], [170, 190], [226, 196], [120, 160], [270, 168]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="13" fill="#8FA67F" />
          ))
        : null}
    </g>
  );
}

function PhotoArt({shot, children}: {shot: Shot; children?: React.ReactNode}) {
  return (
    <>
      {shot.view === 'front' || shot.view === 'back' ? (
        <>
          <path d="M0 262h390v40H0Z" fill="var(--wall-shade)" />
          <Hanger />
          <Shirt isBack={shot.view === 'back'} />
        </>
      ) : null}
      {shot.view === 'label' ? <LabelCloseUp /> : null}
      {shot.view === 'flaw' ? <FlawCloseUp kind={shot.name} /> : null}
      {children}
    </>
  );
}

function SwingTag({price}: {price: number}) {
  return (
    <g {...stylex.props(styles.tagSwing)} style={{transform: \`rotate(\${((48 - price) / 42) * 10}deg)\`}}>
      <path d="M236 74c22 10 50 20 74 46" fill="none" stroke="var(--wire)" strokeWidth="2" />
      <g transform="rotate(7 312 118)">
        <path d="M296 108h34l22 20v82a7 7 0 0 1-7 7h-64a7 7 0 0 1-7-7v-82Z" fill="#FFF9EC" stroke="#D9C49A" strokeWidth="1.5" />
        <circle cx="313" cy="123" r="5" fill="var(--wall)" stroke="#B79B63" strokeWidth="2" />
        <text x="313" y="176" textAnchor="middle" fontSize="33" fontWeight="700" letterSpacing="-1.2" fill="#29211A">
          \${price}
        </text>
        <path d="M288 192h50" stroke="#C9764F" strokeWidth="4" strokeLinecap="round" />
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

  const shot = shots.find(s => s.id === active) ?? shots[0];
  const missing = shots.filter(s => !s.isTaken);

  const takePhoto = (id: string) => {
    setShots(shots.map(s => (s.id === id ? {...s, isTaken: true} : s)));
    setActive(id);
  };
  const startAiming = () => {
    setActive('front');
    setAiming(true);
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

        <div {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.stage)}>
            <svg
              viewBox="0 0 390 296"
              role={isAiming ? 'button' : 'img'}
              tabIndex={isAiming ? 0 : undefined}
              aria-label={isAiming ? 'Tap the flaw on the shirt' : \`\${shot.name} photo, priced at $\${price}\`}
              onClick={aim}
              onKeyDown={aimByKey}
              {...stylex.props(styles.stageArt, isAiming && styles.aim)}>
              <PhotoArt shot={shot}>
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
                {(shot.view === 'front' || shot.view === 'back') && !isAiming ? <SwingTag price={price} /> : null}
              </PhotoArt>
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
                    <svg viewBox="55 16 280 280" width="80" height="80" aria-hidden>
                      <PhotoArt shot={s} />
                    </svg>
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
                <svg viewBox="55 16 280 280" width="112" height="112" aria-hidden>
                  <PhotoArt shot={SHOTS[0]} />
                </svg>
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