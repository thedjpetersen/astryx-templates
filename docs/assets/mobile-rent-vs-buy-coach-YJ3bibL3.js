var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Foothold — Rent vs Buy Coach. Ten years on one ground line: rent below, buy above.
 *
 * Frame: 60px header · one-sentence answer · year skyline · four levers · what-ifs · save bar.
 * Responsive contract: edge to edge on a phone; from 480px a centered 430px column.
 *   The skyline is one SVG that scales with the column.
 * Container policy: skyline and levers sit on the bare page; only what-ifs are cards.
 * Fixture policy: fixed homes and a small deterministic cost model, no clock or network.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BookmarkIcon, CheckIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';

const THEME = {
  '--buy': 'light-dark(#BF4526, #FF9271)',
  '--buy-soft': 'light-dark(#F6CDBF, #5C3125)',
  '--rent': 'light-dark(#2459C9, #8DB4FF)',
  '--rent-soft': 'light-dark(#C9D9FA, #263C66)',
  '--window': 'light-dark(#FFE3A6, #4A2015)',
  '--soil': 'light-dark(#F0F4FC, #151C2B)',
  '--color-accent': 'light-dark(#1F2430, #F1EEE9)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1714)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// MODEL — what each choice has cost you if you stop after \`year\` years.
// ---------------------------------------------------------------------------

interface Home {
  price: number;
  down: number;
  rate: number;
  rent: number;
}

const YEARS = 10;
const GROWTH = 1.026;
const SAVINGS = 1.05;

/** Dollars buying leaves you ahead (negative: renting is ahead). */
function leadAfter(home: Home, year: number): number {
  const monthly = home.rate / 1200;
  const loan = home.price * (1 - home.down / 100);
  const payment = (loan * monthly) / (1 - (1 + monthly) ** -360);
  let balance = loan;
  let value = home.price;
  let owning = 0;
  let renting = 0;
  for (let y = 0; y < year; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      balance = balance * (1 + monthly) - payment;
      owning += payment;
    }
    owning += value * 0.02;
    value *= GROWTH;
    renting += home.rent * 12 * 1.03 ** y;
  }
  const upfront = home.price * (home.down / 100 + 0.03);
  const sale = value * 0.94 - balance;
  const invested = upfront * (SAVINGS ** year - 1);
  return Math.round((renting - invested - (upfront + owning - sale)) / 100) * 100;
}

const leadsFor = (home: Home) => Array.from({length: YEARS}, (_, i) => leadAfter(home, i + 1));

/** First year buying is ahead, or null when it never happens inside ten years. */
function breakEven(home: Home): number | null {
  const index = leadsFor(home).findIndex(lead => lead > 0);
  return index === -1 ? null : index + 1;
}

const usd = (n: number) => \`$\${Math.abs(n).toLocaleString('en-US')}\`;
const years = (n: number) => (n === 1 ? '1 year' : \`\${n} years\`);

interface SavedHome extends Home {
  id: string;
  name: string;
}

const ALDER: SavedHome = {id: 'alder', name: '18 Alder Street', price: 440000, down: 15, rate: 6.4, rent: 2550};
const SAVED: SavedHome[] = [
  ALDER,
  {id: 'quay', name: 'Quay flat, 3B', price: 365000, down: 20, rate: 6.4, rent: 2300},
  {id: 'fern', name: 'Fern Hill house', price: 520000, down: 10, rate: 6.9, rent: 2700},
];

interface WhatIf {
  id: string;
  name: string;
  note: string;
  apply: (home: Home) => Home;
}

const WHAT_IFS: WhatIf[] = [
  {id: 'rate', name: 'Rates fall', note: 'One point lower', apply: h => ({...h, rate: Math.max(3, h.rate - 1)})},
  {id: 'rent', name: 'Rent jumps', note: '$300 more a month', apply: h => ({...h, rent: Math.min(4500, h.rent + 300)})},
  {id: 'offer', name: 'They take less', note: '$30,000 off', apply: h => ({...h, price: Math.max(200000, h.price - 30000)})},
];

interface Lever {
  key: keyof Home;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (n: number) => string;
}

const LEVERS: Lever[] = [
  {key: 'price', label: 'Home price', min: 200000, max: 700000, step: 5000, format: usd},
  {key: 'down', label: 'Down payment', min: 5, max: 40, step: 1, format: n => \`\${n}%\`},
  {key: 'rate', label: 'Loan rate', min: 3, max: 9, step: 0.1, format: n => \`\${n.toFixed(1)}%\`},
  {key: 'rent', label: 'Rent instead', min: 1200, max: 4500, step: 50, format: n => \`\${usd(n)} a month\`},
];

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
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  footer: {position: 'relative', flexShrink: 0, display: 'flex', gap: '10px', paddingInline: '16px', paddingTop: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  answer: {margin: 0, paddingInline: '20px', paddingTop: '6px', fontSize: '32px', lineHeight: '37px', fontWeight: 700, letterSpacing: '-0.025em', fontFamily: 'var(--font-family-heading)', fontVariantNumeric: 'tabular-nums', minHeight: '111px', textWrap: 'balance'},
  buyWord: {color: 'var(--buy)'},
  rentWord: {color: 'var(--rent)'},
  chart: {display: 'block', width: '100%', height: 'auto', marginTop: '8px', cursor: 'ew-resize', touchAction: 'pan-y', userSelect: 'none', ...focus, outlineOffset: '-4px'},
  grown: {transitionProperty: 'fill', transitionDuration: '160ms'},
  levers: {display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '20px', paddingTop: '22px'},
  leverHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '16px', lineHeight: '22px'},
  leverValue: {fontSize: '17px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  section: {paddingInline: '20px', paddingTop: '30px', paddingBottom: '12px'},
  cards: {display: 'flex', gap: '10px', overflowX: 'auto', paddingInline: '20px', paddingBottom: '28px', scrollbarWidth: 'none', scrollSnapType: 'x proximity', scrollPaddingInline: '20px'},
  card: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0, width: '158px', padding: '16px', borderRadius: '22px', backgroundColor: 'var(--color-background-muted)', scrollSnapAlign: 'start'},
  tip: {marginTop: 'auto', paddingTop: '16px', fontSize: '26px', lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  savedRow: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '64px', paddingInline: '4px'},
  savedItem: {borderTopWidth: {default: '1px', ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  saveForm: {display: 'flex', alignItems: 'flex-end', gap: '10px'},
});

// ---------------------------------------------------------------------------
// SKYLINE
// ---------------------------------------------------------------------------

const GROUND = 158;
const LEFT = 16;
const SLOT = (390 - LEFT * 2) / YEARS;

function yearHeight(lead: number): number {
  const reach = lead > 0 ? 116 : 72;
  return Math.max(6, reach * (1 - Math.exp(-Math.abs(lead) / 42000)));
}

function Tower({lead, x, isOn}: {lead: number; x: number; isOn: boolean}) {
  const w = SLOT - 7;
  const left = x - w / 2;
  const h = yearHeight(lead);
  if (lead <= 0) {
    return <rect x={left} y={GROUND + 3} width={w} height={h} rx="5" fill={isOn ? 'var(--rent)' : 'var(--rent-soft)'} {...stylex.props(styles.grown)} />;
  }
  const top = GROUND - h;
  const roof = Math.min(13, h * 0.6);
  const rows = Math.max(0, Math.floor((h - roof - 6) / 15));
  return (
    <g>
      <path
        d={\`M\${left} \${GROUND}V\${top + roof}L\${x} \${top}L\${left + w} \${top + roof}V\${GROUND}Z\`}
        fill={isOn ? 'var(--buy)' : 'var(--buy-soft)'}
        stroke={isOn ? 'var(--buy)' : 'var(--buy-soft)'}
        strokeWidth="3"
        strokeLinejoin="round"
        {...stylex.props(styles.grown)}
      />
      {Array.from({length: rows}, (_, r) => (
        <g key={r} fill={isOn ? 'var(--window)' : 'var(--color-background-surface)'} opacity={isOn ? 1 : 0.6}>
          <rect x={x - 8.5} y={top + roof + 4 + r * 15} width="6" height="8" rx="1" />
          <rect x={x + 2.5} y={top + roof + 4 + r * 15} width="6" height="8" rx="1" />
        </g>
      ))}
    </g>
  );
}

function Skyline({leads, year, onYear}: {leads: number[]; year: number; onYear: (year: number) => void}) {
  const clamp = (n: number) => Math.max(1, Math.min(YEARS, n));
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onYear(clamp(Math.ceil((((event.clientX - box.left) / box.width) * 390 - LEFT) / SLOT)));
  };
  const onKey = (event: KeyboardEvent) => {
    const next = {ArrowLeft: year - 1, ArrowDown: year - 1, ArrowRight: year + 1, ArrowUp: year + 1, Home: 1, End: YEARS}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onYear(clamp(next));
  };
  const lead = leads[year - 1];
  const x = (n: number) => LEFT + SLOT * (n - 0.5);
  return (
    <svg
      viewBox="0 0 390 272"
      role="slider"
      tabIndex={0}
      aria-label="Years you stay"
      aria-valuemin={1}
      aria-valuemax={YEARS}
      aria-valuenow={year}
      aria-valuetext={\`\${years(year)}, \${lead > 0 ? 'buying' : 'renting'} ahead by \${usd(lead)}\`}
      onKeyDown={onKey}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => event.currentTarget.hasPointerCapture(event.pointerId) && pick(event)}
      {...stylex.props(styles.chart)}>
      <rect y={GROUND} width="390" height="114" fill="var(--soil)" />
      {leads.map((value, i) => (
        <Tower key={i} lead={value} x={x(i + 1)} isOn={i + 1 === year} />
      ))}
      <path d={\`M0 \${GROUND}H390\`} stroke="var(--color-text-primary)" strokeWidth="3" />
      <g fontSize="14" textAnchor="middle" fontWeight="600">
        {leads.map((_, i) => {
          const isOn = i + 1 === year;
          return (
            <g key={i}>
              {isOn ? <circle cx={x(i + 1)} cy="252" r="15" fill="var(--color-accent)" /> : null}
              <text x={x(i + 1)} y="257" fill={isOn ? 'var(--color-on-accent)' : 'var(--color-text-secondary)'}>
                {i + 1}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function FootholdMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden {...stylex.props(styles.block)}>
      <path d="M5 17 17 6l12 11v3H5Z" fill="var(--buy)" />
      <path d="M5 22h24v6H5Z" fill="var(--rent)" />
      <path d="M2 21h30" stroke="var(--color-text-primary)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

function TipYear({at}: {at: number | null}) {
  return <span {...stylex.props(styles.tip, at === null ? styles.rentWord : styles.buyWord)}>{at === null ? 'Never' : \`Year \${at}\`}</span>;
}

export default function MobileRentVsBuyCoachTemplate() {
  const [home, setHome] = useState<Home>(ALDER);
  const [year, setYear] = useState(8);
  const [saved, setSaved] = useState<SavedHome[]>(SAVED);
  const [isSaving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const scroller = useRef<HTMLDivElement>(null);
  const leads = leadsFor(home);
  const lead = leads[year - 1];
  const tips = breakEven(home);
  const openHome = saved.find(s => s.price === home.price && s.down === home.down && s.rate === home.rate && s.rent === home.rent);

  const tryWhatIf = (whatIf: WhatIf) => {
    const before = home;
    setHome(whatIf.apply(home));
    scroller.current?.scrollTo({top: 0, behavior: 'smooth'});
    setToast({text: \`\${whatIf.name}: \${whatIf.note.toLowerCase()}\`, undo: () => setHome(before)});
  };
  const save = () => {
    const label = name.trim();
    if (label === '') return;
    setSaved([{...home, id: \`home-\${saved.length}\`, name: label}, ...saved]);
    setName('');
  };

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <FootholdMark />
          <Heading level={1} style={{fontSize: 20}}>{openHome?.name ?? 'Your numbers'}</Heading>
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)}>
          <p aria-live="polite" {...stylex.props(styles.answer)}>
            {\`Stay \${years(year)} and \`}
            <span {...stylex.props(lead > 0 ? styles.buyWord : styles.rentWord)}>{lead > 0 ? 'buying' : 'renting'}</span>
            {\` leaves you \${usd(lead)} ahead\`}
          </p>
          <Skyline leads={leads} year={year} onYear={setYear} />

          <section aria-label="Your numbers" {...stylex.props(styles.levers)}>
            {LEVERS.map(lever => (
              <div key={lever.key}>
                <div {...stylex.props(styles.leverHead)}>
                  <span>{lever.label}</span>
                  <span {...stylex.props(styles.leverValue)}>{lever.format(home[lever.key])}</span>
                </div>
                <Slider
                  label={lever.label}
                  isLabelHidden
                  min={lever.min}
                  max={lever.max}
                  step={lever.step}
                  value={home[lever.key]}
                  valueDisplay="none"
                  formatValue={lever.format}
                  onChange={(value: number) => setHome({...home, [lever.key]: Math.round(value * 10) / 10})}
                  containerStyle={{paddingBlock: 12}}
                />
              </div>
            ))}
          </section>

          <div {...stylex.props(styles.section)}>
            <Heading level={2} style={{fontSize: 20}}>What would tip it sooner?</Heading>
            <p {...stylex.props(styles.sub)}>
              {tips === null ? 'Renting stays ahead for all ten years' : \`Today buying pulls ahead in year \${tips}\`}
            </p>
          </div>
          <div {...stylex.props(styles.cards)}>
            {WHAT_IFS.map(whatIf => (
              <button key={whatIf.id} type="button" {...stylex.props(styles.press, styles.card)} onClick={() => tryWhatIf(whatIf)}>
                <span {...stylex.props(styles.title)}>{whatIf.name}</span>
                <p {...stylex.props(styles.sub)}>{whatIf.note}</p>
                <TipYear at={breakEven(whatIf.apply(home))} />
              </button>
            ))}
          </div>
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
          <Button
            label="Save and compare"
            variant="primary"
            icon={<Icon icon={BookmarkIcon} size="md" />}
            style={{height: 50, width: '100%', fontSize: 17}}
            onClick={() => setSaving(true)}
          />
        </footer>

        <BottomSheet label="Saved homes" isOpen={isSaving} onOpenChange={setSaving} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <Heading level={2}>Saved homes</Heading>
            {openHome === undefined ? (
              <div {...stylex.props(styles.saveForm)}>
                <TextInput label="Name this home" value={name} onChange={setName} onEnter={save} placeholder="Corner house" width="100%" controlStyle={{height: 48, fontSize: 16}} />
                <Button label="Save" variant="primary" isDisabled={name.trim() === ''} style={{height: 48, flexShrink: 0, minWidth: 84}} onClick={save} />
              </div>
            ) : null}
            <ul {...stylex.props(styles.list)}>
              {saved.map(item => (
                <li key={item.id} {...stylex.props(styles.savedItem)}>
                  <button
                    type="button"
                    aria-pressed={item === openHome}
                    {...stylex.props(styles.press, styles.savedRow)}
                    onClick={() => {
                      setHome(item);
                      setSaving(false);
                    }}>
                    <span {...stylex.props(styles.grow)}>
                      <span {...stylex.props(styles.title)}>{item.name}</span>
                      <p {...stylex.props(styles.sub)}>
                        {usd(item.price)} or {usd(item.rent)} rent
                      </p>
                    </span>
                    <span {...stylex.props(styles.leverValue, breakEven(item) === null ? styles.rentWord : styles.buyWord)}>
                      {breakEven(item) === null ? 'Rent' : \`Year \${breakEven(item)}\`}
                    </span>
                    <span style={{width: 20}}>{item === openHome ? <Icon icon={CheckIcon} size="md" /> : null}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};