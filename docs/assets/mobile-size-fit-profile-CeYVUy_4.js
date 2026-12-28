var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Selvage — Living Fit Profile. Pull the tape and every brand's label re-sizes itself.
 *
 * Frame: header with units · dress form and three measurements · tape · six woven labels.
 * Responsive contract: form and tape scale with the column, labels stay three across;
 *   from 480px a centered 430px column.
 * Container policy: labels are drawn garment tags, not cards; everything else is bare.
 * Fixture policy: fixed size charts. Sizes are always derived, except where you override one.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--studio': 'light-dark(#E9EEF0, #1B2529)',
  '--linen': 'light-dark(#EFE3CC, #CDBD9F)',
  '--linen-side': 'light-dark(#DCCBAA, #AE9C7B)',
  '--seam': 'light-dark(#B7A27B, #857452)',
  '--tape': 'light-dark(#FFD02E, #FFD02E)',
  '--needle': 'light-dark(#D4342B, #FF6F61)',
  '--color-accent': 'light-dark(#22343C, #F3EBDB)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1B2226)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Part = 'chest' | 'waist' | 'hip';
type Unit = 'cm' | 'in';
type Body = Record<Part, number>;

const PARTS: {id: Part; name: string; at: number}[] = [
  {id: 'chest', name: 'Chest', at: 112},
  {id: 'waist', name: 'Waist', at: 172},
  {id: 'hip', name: 'Hip', at: 232},
];
const RANGE: Record<Part, [number, number]> = {chest: [80, 122], waist: [62, 108], hip: [80, 124]};
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const MEDIUM = 2;

interface Brand {
  id: string;
  name: string;
  /** Largest chest, waist and hip that still fits a medium. */
  medium: Body;
  /** Centimeters between one size and the next. */
  grade: number;
  cloth: string;
  thread: string;
  font: string;
  spacing?: string;
}

const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = 'var(--font-family-code)';
const BRANDS: Brand[] = [
  {id: 'kessler', name: 'Kessler', medium: {chest: 98, waist: 86, hip: 102}, grade: 6, cloth: '#1D2A44', thread: '#F3E9D2', font: SERIF},
  {id: 'arno', name: 'Arno', medium: {chest: 99, waist: 87, hip: 103}, grade: 5, cloth: '#F6F1E6', thread: '#B2322A', font: 'var(--font-family-heading)', spacing: '0.08em'},
  {id: 'rhode', name: 'Rhode', medium: {chest: 98, waist: 85, hip: 101}, grade: 6, cloth: '#7A2E3A', thread: '#F6D7C3', font: SERIF},
  {id: 'duval', name: 'Duval', medium: {chest: 96, waist: 84, hip: 100}, grade: 5, cloth: '#E3B23C', thread: '#2C2413', font: 'var(--font-family-heading)'},
  {id: 'motoyama', name: 'Motoyama', medium: {chest: 102, waist: 90, hip: 106}, grade: 6, cloth: '#14161A', thread: '#E8EAEC', font: MONO},
  {id: 'field', name: 'Field', medium: {chest: 100.5, waist: 88, hip: 104}, grade: 7, cloth: '#4C6B4F', thread: '#F4F0DC', font: 'var(--font-family-heading)'},
];

const clampSize = (n: number) => Math.max(0, Math.min(SIZES.length - 1, n));
const topOf = (brand: Brand, part: Part, size: number) => brand.medium[part] + (size - MEDIUM) * brand.grade;

/** The smallest size whose chest, waist and hip all still fit. */
function sizeIn(brand: Brand, body: Body): number {
  const needed = PARTS.map(({id}) => MEDIUM + Math.ceil((body[id] - brand.medium[id]) / brand.grade));
  return clampSize(Math.max(...needed));
}

function feel(brand: Brand, body: Body, size: number): string {
  const slack = Math.min(...PARTS.map(({id}) => topOf(brand, id, size) - body[id]));
  if (slack < 0) return 'Too tight';
  if (slack <= 1) return 'Close fit';
  return slack >= brand.grade - 1.5 ? 'Roomy' : 'Just right';
}

const show = (cm: number, unit: Unit) => (unit === 'cm' ? String(cm) : (cm / 2.54).toFixed(1));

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

const flip = stylex.keyframes({
  from: {transform: 'perspective(500px) rotateX(-86deg)', opacity: 0.2},
  to: {transform: 'perspective(500px) rotateX(0deg)', opacity: 1},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  studio: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--studio)'},
  form: {display: 'block', width: '100%', height: 'auto'},
  measure: {position: 'absolute', insetInlineStart: '58.5%', width: '38.5%', height: '60px', transform: 'translateY(-50%)', paddingInline: '14px', borderRadius: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  measureOn: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low)'},
  measureName: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  measureValue: {fontSize: '22px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  measureBig: {fontSize: '34px', lineHeight: '40px', letterSpacing: '-0.035em'},
  tape: {display: 'block', width: '100%', height: 'auto', flexShrink: 0, cursor: 'grab', touchAction: 'pan-y', userSelect: 'none', ...focus, outlineOffset: '-4px'},
  labels: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: '12px', rowGap: '18px', paddingInline: '20px', paddingTop: '16px', paddingBottom: '28px'},
  brand: {display: 'block', textAlign: 'center'},
  label: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', height: '132px', borderRadius: '6px', transformOrigin: 'top', boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.35), var(--shadow-low)', animationName: {default: flip, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '340ms', animationTimingFunction: 'var(--ease-standard)'},
  labelName: {fontSize: '14px', lineHeight: '18px', fontWeight: 600},
  labelSize: {fontSize: '50px', lineHeight: '52px', fontWeight: 700, letterSpacing: '-0.02em'},
  weave: {position: 'absolute', inset: '7px', borderWidth: '1.5px', borderStyle: 'dashed', borderColor: 'currentColor', opacity: 0.55, borderRadius: '3px'},
  feel: {display: 'block', paddingTop: '8px', fontSize: '15px', lineHeight: '20px', fontWeight: 600},
  chart: {display: 'flex', flexDirection: 'column', gap: '4px'},
  sizeRow: {display: 'grid', gridTemplateColumns: '44px 1fr 20px', alignItems: 'center', gap: '12px', width: '100%', minHeight: '48px', paddingInline: '14px', borderRadius: '16px'},
  sizeOn: {backgroundColor: 'var(--color-background-muted)'},
  sizeName: {fontSize: '19px', fontWeight: 700},
  scale: {position: 'relative', height: '12px', borderRadius: '6px', backgroundColor: 'var(--color-border)'},
  span: {position: 'absolute', insetBlock: 0, borderRadius: '6px', backgroundColor: 'var(--color-border-emphasized)'},
  spanOn: {backgroundColor: 'var(--color-accent)'},
  you: {position: 'absolute', insetBlock: '-8px', width: '4px', marginInlineStart: '-2px', borderRadius: '2px', backgroundColor: 'var(--needle)'},
  sheetTop: {display: 'grid', gridTemplateColumns: '108px 1fr', alignItems: 'center', gap: '18px'},
});

// ---------------------------------------------------------------------------
// DRESS FORM
// ---------------------------------------------------------------------------

const CX = 118;

function DressForm({body, active}: {body: Body; active: Part}) {
  const chest = 54 + (body.chest - 98) * 0.95;
  const waist = 41 + (body.waist - 84) * 0.95;
  const hip = 55 + (body.hip - 99) * 0.95;
  const side = (s: 1 | -1) =>
    \`C\${CX + s * 20} 58 \${CX + s * 46} 54 \${CX + s * 52} 70C\${CX + s * 56} 82 \${CX + s * (chest - 2)} 92 \${CX + s * chest} 112C\${CX + s * chest} 136 \${CX + s * waist} 148 \${CX + s * waist} 172C\${CX + s * waist} 196 \${CX + s * hip} 208 \${CX + s * hip} 232C\${CX + s * hip} 246 \${CX + s * (hip - 4)} 254 \${CX + s * (hip - 7)} 260\`;
  const right = \`M\${CX} 44H\${CX + 17}\${side(1)}H\${CX}Z\`;
  const left = \`M\${CX} 44H\${CX - 17}\${side(-1)}H\${CX}Z\`;
  const wide = {chest, waist, hip}[active];
  const y = PARTS.find(p => p.id === active)?.at ?? 112;
  const band = (offset: number) => \`M\${CX - wide - 1} \${y - 4 + offset}Q\${CX} \${y + 12 + offset} \${CX + wide + 1} \${y - 4 + offset}\`;
  return (
    <svg viewBox="0 0 390 296" role="img" aria-label={\`Dress form with a tape at the \${active}\`} {...stylex.props(styles.form)}>
      <path d="M0 284h390v12H0Z" fill="var(--linen-side)" opacity="0.5" />
      <path d={\`M\${CX} 256v30M\${CX - 38} 286h76\`} stroke="#6A4A2E" strokeWidth="8" strokeLinecap="round" />
      <path d={\`M\${CX - 15} 26h30l2 20h-34Z\`} fill="#8A5F3B" />
      <ellipse cx={CX} cy="25" rx="15" ry="6" fill="#A8774C" />
      <path d={left} fill="var(--linen)" />
      <path d={right} fill="var(--linen-side)" />
      <path d={right} fill="var(--linen)" transform={\`translate(\${CX * 0.32} 0) scale(0.68 1)\`} />
      <path d={\`M\${CX} 46V260M\${CX - 22} 62C\${CX - 34} 110 \${CX - 14} 160 \${CX - 30} 260M\${CX + 22} 62C\${CX + 34} 110 \${CX + 14} 160 \${CX + 30} 260\`} fill="none" stroke="var(--seam)" strokeWidth="1.500" />
      {PARTS.filter(p => p.id !== active).map(p => {
        const half = {chest, waist, hip}[p.id];
        return <path key={p.id} d={\`M\${CX - half} \${p.at - 3}Q\${CX} \${p.at + 11} \${CX + half} \${p.at - 3}\`} fill="none" stroke="var(--seam)" strokeWidth="2" strokeDasharray="4 5" />;
      })}
      <path d={band(0)} fill="none" stroke="#2A2412" strokeWidth="19" />
      <path d={band(0)} fill="none" stroke="var(--tape)" strokeWidth="16" />
      <path d={band(-4)} fill="none" stroke="#2A2412" strokeWidth="7" strokeDasharray="1.500 6.500" />
      <path d={\`M\${CX + 6} \${y + 1}h15l3 50-9-5-9 6Z\`} fill="var(--tape)" stroke="#2A2412" strokeWidth="1.500" strokeLinejoin="round" />
      <path d={\`M\${CX + 9} \${y + 12}h7M\${CX + 10} \${y + 20}h5M\${CX + 9} \${y + 28}h7M\${CX + 10} \${y + 36}h5\`} stroke="#2A2412" strokeWidth="1.500" />
      <path d={\`M\${CX + wide + 8} \${y - 2}H228\`} stroke="var(--color-text-secondary)" strokeWidth="1.500" strokeDasharray="2 4" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// TAPE
// ---------------------------------------------------------------------------

const PER_CM = 40;

function Tape({part, value, unit, onValue}: {part: Part; value: number; unit: Unit; onValue: (value: number) => void}) {
  const start = useRef({x: 0, value: 0, scale: 1});
  const [min, max] = RANGE[part];
  const settle = (n: number) => Math.max(min, Math.min(max, Math.round(n * 2) / 2));
  const onKey = (event: KeyboardEvent) => {
    const next = {ArrowLeft: value - 0.5, ArrowDown: value - 0.5, ArrowRight: value + 0.5, ArrowUp: value + 0.5, PageDown: value - 5, PageUp: value + 5, Home: min, End: max}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onValue(settle(next));
  };
  const onDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = {x: event.clientX, value, scale: 390 / event.currentTarget.getBoundingClientRect().width};
  };
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    onValue(settle(start.current.value - ((event.clientX - start.current.x) * start.current.scale) / PER_CM));
  };
  const step = unit === 'cm' ? 1 : 2.54;
  const minor = unit === 'cm' ? 2 : 8;
  const first = Math.floor((value - 6) / step);
  const marks = Array.from({length: Math.ceil(12 / step) + 2}, (_, i) => first + i);
  const x = (cm: number) => 195 + (cm - value) * PER_CM;
  return (
    <svg
      viewBox="0 0 390 92"
      role="slider"
      tabIndex={0}
      aria-label={\`\${part} measurement\`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={\`\${show(value, unit)} \${unit === 'cm' ? 'centimeters' : 'inches'}\`}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerMove={onMove}
      {...stylex.props(styles.tape)}>
      <path d="M0 0h390v92H0Z" fill="var(--tape)" />
      <path d="M0 3h390M0 89h390" stroke="#2A2412" strokeWidth="2" />
      {marks.map(n => (
        <g key={n} stroke="#2A2412">
          <path d={\`M\${x(n * step)} 4v30\`} strokeWidth="2.500" />
          {Array.from({length: minor - 1}, (_, i) => (
            <path key={i} d={\`M\${x((n + (i + 1) / minor) * step)} 4v\${(i + 1) * 2 === minor ? 20 : 12}\`} strokeWidth="1.500" />
          ))}
          <text x={x(n * step)} y="70" textAnchor="middle" fontSize={unit === 'cm' ? 20 : 26} fontWeight="700" stroke="none" fill={unit === 'cm' && n % 5 === 0 ? '#B3261E' : '#2A2412'}>
            {n}
          </text>
        </g>
      ))}
      <path d="M195 0V44" stroke="#B3261E" strokeWidth="5" strokeLinecap="round" />
      <path d="M181 0h28l-14 18Z" fill="#B3261E" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// WOVEN LABEL
// ---------------------------------------------------------------------------

function WovenLabel({brand, size}: {brand: Brand; size: number}) {
  return (
    <span key={size} {...stylex.props(styles.label)} style={{backgroundColor: brand.cloth, color: brand.thread, fontFamily: brand.font}}>
      <span {...stylex.props(styles.weave)} />
      <span {...stylex.props(styles.labelName)} style={{letterSpacing: brand.spacing}}>
        {brand.name}
      </span>
      <span {...stylex.props(styles.labelSize)}>{SIZES[size]}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

export default function MobileSizeFitProfileTemplate() {
  const [body, setBody] = useState<Body>({chest: 98, waist: 84, hip: 99});
  const [part, setPart] = useState<Part>('chest');
  const [unit, setUnit] = useState<Unit>('cm');
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const open = BRANDS.find(b => b.id === openId);
  const sizeOf = (brand: Brand) => picks[brand.id] ?? sizeIn(brand, body);
  const at = (cm: number) => \`\${Math.max(0, Math.min(100, ((cm - 84) / 32) * 100))}%\`;

  const pick = (brand: Brand, size: number) => {
    const before = picks;
    setPicks({...picks, [brand.id]: size});
    setToast({text: \`\${brand.name} set to \${SIZES[size]}\`, undo: () => setPicks(before)});
    setOpenId(null);
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)} style={{backgroundColor: 'var(--studio)', paddingInlineEnd: 16}}>
          <div {...stylex.props(styles.grow)}>
            <Heading level={1} style={{fontSize: 24}}>Your fit</Heading>
          </div>
          <SegmentedControl label="Units" value={unit} onChange={value => setUnit(value as Unit)} layout="fill" style={{height: 44, width: 116}}>
            <SegmentedControlItem value="cm" label="cm" style={{height: 38}} />
            <SegmentedControlItem value="in" label="in" style={{height: 38}} />
          </SegmentedControl>
        </header>

        <div {...stylex.props(styles.scroll)}>
          <div {...stylex.props(styles.studio)}>
            <DressForm body={body} active={part} />
            {PARTS.map(p => (
              <button key={p.id} type="button" aria-pressed={p.id === part} aria-label={\`Measure \${p.name.toLowerCase()}, now \${show(body[p.id], unit)}\`} {...stylex.props(styles.press, styles.measure, p.id === part && styles.measureOn)} style={{top: \`\${(p.at / 296) * 100}%\`}} onClick={() => setPart(p.id)}>
                <span {...stylex.props(styles.measureName)}>{p.name}</span>
                <span {...stylex.props(styles.measureValue, p.id === part && styles.measureBig)}>{show(body[p.id], unit)}</span>
              </button>
            ))}
          </div>
          <Tape part={part} value={body[part]} unit={unit} onValue={value => setBody({...body, [part]: value})} />

          <section aria-label="Your size by brand" {...stylex.props(styles.labels)}>
            {BRANDS.map(brand => {
              const size = sizeOf(brand);
              return (
                <button key={brand.id} type="button" aria-label={\`\${brand.name}, size \${SIZES[size]}, \${feel(brand, body, size)}\`} {...stylex.props(styles.press, styles.brand)} onClick={() => setOpenId(brand.id)}>
                  <WovenLabel key={size} brand={brand} size={size} />
                  <span {...stylex.props(styles.feel)}>{picks[brand.id] === undefined ? feel(brand, body, size) : 'Your pick'}</span>
                </button>
              );
            })}
          </section>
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

        <BottomSheet label={open?.name ?? 'Brand'} isOpen={open !== undefined} onOpenChange={() => setOpenId(null)} height="hug" style={{maxWidth: 430}}>
          {open ? (
            <div {...stylex.props(styles.sheet)}>
              <div {...stylex.props(styles.sheetTop)}>
                <WovenLabel brand={open} size={sizeOf(open)} />
                <div>
                  <Heading level={2}>{feel(open, body, sizeOf(open))}</Heading>
                  <p {...stylex.props(styles.sub)} style={{fontSize: 17, lineHeight: '24px'}}>
                    {SIZES[sizeOf(open)]} fits a chest up to {show(topOf(open, 'chest', sizeOf(open)), unit)} {unit}. The red line is you.
                  </p>
                </div>
              </div>
              <div {...stylex.props(styles.chart)}>
                {SIZES.slice(1, 5).map((name, i) => {
                  const size = i + 1;
                  const isOn = size === sizeOf(open);
                  const top = topOf(open, 'chest', size);
                  return (
                    <button key={name} type="button" aria-pressed={isOn} aria-label={\`I wear \${name}, chest \${show(top - open.grade, unit)} to \${show(top, unit)}\`} {...stylex.props(styles.press, styles.sizeRow, isOn && styles.sizeOn)} onClick={() => pick(open, size)}>
                      <span {...stylex.props(styles.sizeName)}>{name}</span>
                      <span {...stylex.props(styles.scale)}>
                        <span {...stylex.props(styles.span, isOn && styles.spanOn)} style={{left: at(top - open.grade), width: \`\${(open.grade / 32) * 100}%\`}} />
                        <span {...stylex.props(styles.you)} style={{left: at(body.chest)}} />
                      </span>
                      {isOn ? <Icon icon={CheckIcon} size="md" /> : <span />}
                    </button>
                  );
                })}
              </div>
              {picks[open.id] === undefined ? (
                <p {...stylex.props(styles.sub)}>Wear something else here? Tap that size and we’ll remember it.</p>
              ) : (
                <Button
                  label="Use my measurements again"
                  variant="secondary"
                  style={{height: 50, fontSize: 17}}
                  onClick={() => {
                    setPicks(Object.fromEntries(Object.entries(picks).filter(([id]) => id !== open.id)));
                    setOpenId(null);
                  }}
                />
              )}
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};