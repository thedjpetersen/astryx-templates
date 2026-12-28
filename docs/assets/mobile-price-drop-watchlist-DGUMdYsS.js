var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Kestrel: name your price for a thing, then forget about it.
 *
 * Frame: one phone column. The chosen thing with ninety days of prices and a
 * line you drag to your price | everything watched, split by whether it has
 * reached your price.
 *
 * Nothing stores "ready". A thing is at your price when its price is at or
 * under your line, so dragging the line past today's price moves its row up a
 * section while you hold it.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the
 * column stays 430px in the middle of the page. The chart stays put and the
 * list scrolls under it.
 *
 * Container policy: one tinted panel for the chosen thing, rows for the rest.
 *
 * Fixture policy: nine fixed things. Prices are worked out from a seed.
 */

import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {BellRingIcon, CheckIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= THINGS =============

type Art = 'lamp' | 'kettle' | 'shelf' | 'headphones' | 'chair' | 'boots' | 'tent' | 'keyboard' | 'pan' | 'throw' | 'moka';

interface Thing {
  id: Art;
  name: string;
  shop: string;
  price: number;
  /** What it usually costs. */
  usual: number;
  target: number;
  seed: number;
}

const THINGS: Thing[] = [
  {id: 'lamp', name: 'Arc floor lamp', shop: 'Homeroom', price: 149, usual: 182, target: 160, seed: 3},
  {id: 'kettle', name: 'Gooseneck kettle', shop: 'Pourly', price: 84, usual: 104, target: 85, seed: 11},
  {id: 'shelf', name: 'Walnut desk shelf', shop: 'Grain & Co', price: 139, usual: 165, target: 125, seed: 5},
  {id: 'keyboard', name: 'Low keyboard', shop: 'Keyhole', price: 129, usual: 149, target: 119, seed: 8},
  {id: 'pan', name: 'Cast iron pan', shop: 'Pourly', price: 62, usual: 75, target: 55, seed: 14},
  {id: 'chair', name: 'Reading chair', shop: 'Homeroom', price: 612, usual: 690, target: 540, seed: 2},
  {id: 'tent', name: 'Two person tent', shop: 'Outpost', price: 289, usual: 340, target: 245, seed: 9},
  {id: 'boots', name: 'Leather boots', shop: 'Outpost', price: 178, usual: 210, target: 150, seed: 6},
  {id: 'headphones', name: 'Quiet headphones', shop: 'Keyhole', price: 248, usual: 299, target: 199, seed: 12},
];

const FOUND: Thing[] = [
  {id: 'throw', name: 'Wool throw', shop: 'Homeroom', price: 98, usual: 120, target: 85, seed: 4},
  {id: 'moka', name: 'Stovetop moka pot', shop: 'Pourly', price: 44, usual: 48, target: 38, seed: 7},
];

const DAYS = 90;

/** How far each stretch of days sat between the best sale (0) and the usual price (1). */
const STRETCHES = [1, 0.86, 1, 0.42, 0.7, 1, 0.9, 0, 0.94, 1, 0.62];

/** Ninety daily prices. Shops hold a price, then change it, so these are steps. */
function history(t: Thing): number[] {
  const best = t.price - (t.usual - t.price) * 0.75;
  return Array.from({length: DAYS}, (_, i) => {
    if (i >= 82) return t.price;
    const stretch = STRETCHES[(Math.floor(i / 7.5) * 4 + t.seed) % STRETCHES.length];
    return Math.round(best + (t.usual - best) * stretch);
  });
}

const HISTORY = Object.fromEntries([...THINGS, ...FOUND].map(t => [t.id, history(t)])) as Record<Art, number[]>;

function range(t: Thing): [number, number] {
  const h = HISTORY[t.id];
  const low = Math.min(...h);
  const high = Math.max(...h);
  return [Math.floor(low - (high - low) * 0.18), Math.ceil(high + (high - low) * 0.12)];
}

function sentence(t: Thing) {
  const days = HISTORY[t.id].filter(p => p <= t.target).length;
  if (t.price <= t.target) return \`$\${t.usual - t.price} less than it usually costs\`;
  if (days === 0) return \`It hasn’t been this low in \${DAYS} days\`;
  return \`\${days} \${days === 1 ? 'day' : 'days'} this low in the last \${DAYS}\`;
}

const TOKENS = {
  '--rust': 'light-dark(#A6430A, #FFAE70)',
  '--fill': 'light-dark(#A6430A, #F39A55)',
  '--on-fill': 'light-dark(#FFFFFF, #2B1002)',
  '--panel': 'light-dark(#E6ECF2, #28303A)',
  '--slate': 'light-dark(#3E5870, #A9C1D8)',
  '--under': 'light-dark(#F0A15F, #8A4A1D)',
  '--good': 'light-dark(#15693F, #7FD6A4)',
} as CSSProperties;

// ============= SCREEN =============

export default function MobilePriceDropWatchlistTemplate() {
  const [things, setThings] = useState(THINGS);
  const [chosen, setChosen] = useState<Art>('shelf');
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const thing = things.find(t => t.id === chosen) ?? things[0];
  const ready = things.filter(t => t.price <= t.target);
  const waiting = things.filter(t => t.price > t.target).sort((a, b) => a.price - a.target - (b.price - b.target));

  const aim = (id: Art, target: number) => setThings(ts => ts.map(t => (t.id === id ? {...t, target} : t)));
  const settled = (before: number) => {
    if (!thing || thing.price > thing.target || thing.price <= before) return;
    setToast({text: \`\${thing.name} is at your price\`, undo: () => aim(thing.id, before)});
  };
  const drop = (t: Thing, text: string) => {
    const before = things;
    setThings(ts => ts.filter(x => x.id !== t.id));
    setToast({text, undo: () => { setThings(before); setChosen(t.id); }});
  };

  const row = (t: Thing) => {
    const gap = t.price - t.target;
    return (
      <li key={t.id}>
        <button type="button" aria-current={t.id === thing?.id ? 'true' : undefined} {...stylex.props(styles.row, t.id === thing?.id && styles.rowOn)} onClick={() => setChosen(t.id)}>
          <span {...stylex.props(styles.tray)}><ThingArt art={t.id} size={52} /></span>
          <span {...stylex.props(styles.rowText)}>
            <span {...stylex.props(styles.name)}>{t.name}</span>
            <span {...stylex.props(styles.sub, gap <= 0 && styles.good)}>{gap <= 0 ? \`$\${t.usual - t.price} off\` : \`$\${gap} to go\`}</span>
          </span>
          <Spark thing={t} />
          <span {...stylex.props(styles.price, gap <= 0 && styles.good)}>\${t.price}</span>
        </button>
      </li>
    );
  };

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <section aria-label={thing ? thing.name : 'Kestrel'} {...stylex.props(styles.hero)}>
          <div {...stylex.props(styles.bar)}>
            <Mark />
            <h1 {...stylex.props(styles.brand)}>Kestrel</h1>
            <button type="button" aria-label="Watch something new" {...stylex.props(styles.iconButton, styles.plus)} onClick={() => setAdding(true)}><Icon icon={PlusIcon} size="md" /></button>
          </div>
          {thing ? (
            <>
              <div {...stylex.props(styles.lead)}>
                <ThingArt art={thing.id} size={92} />
                <div {...stylex.props(styles.leadText)}>
                  <h2 {...stylex.props(styles.leadName)}>{thing.name}</h2>
                  <p {...stylex.props(styles.leadPrice)}>\${thing.price}<span {...stylex.props(styles.leadShop)}>at {thing.shop}</span></p>
                </div>
                <button type="button" aria-label={\`Stop watching \${thing.name}\`} {...stylex.props(styles.iconButton)} onClick={() => drop(thing, \`Stopped watching \${thing.name}\`)}><Icon icon={XIcon} size="sm" /></button>
              </div>
              <Chart thing={thing} onAim={n => aim(thing.id, n)} onSettled={settled} />
              <div {...stylex.props(styles.verdict)}>
                <p role="status" {...stylex.props(styles.verdictText)}>{sentence(thing)}</p>
                {thing.price <= thing.target ? (
                  <button type="button" {...stylex.props(styles.primary, styles.short)} onClick={() => drop(thing, \`Bought \${thing.name} for $\${thing.price}\`)}><Icon icon={CheckIcon} size="sm" />I bought it</button>
                ) : (
                  <span {...stylex.props(styles.promise)}><Icon icon={BellRingIcon} size="sm" />We’ll tell you</span>
                )}
              </div>
            </>
          ) : null}
        </section>

        <div {...stylex.props(styles.scroll, styles.pad)}>
          {things.length === 0 ? (
            <div {...stylex.props(styles.empty)}><Mark big /><Heading level={2}>Nothing to watch</Heading><p {...stylex.props(styles.emptyText)}>Add something and drag the line to the price you’d pay.</p></div>
          ) : null}
          {ready.length > 0 ? <h2 {...stylex.props(styles.h2)}>At your price</h2> : null}
          <ul {...stylex.props(styles.list)}>{ready.map(row)}</ul>
          {waiting.length > 0 ? <h2 {...stylex.props(styles.h2)}>Still waiting</h2> : null}
          <ul {...stylex.props(styles.list)}>{waiting.map(row)}</ul>
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
            </div>
          ) : null}
        </div>
      </main>

      <BottomSheet height="hug" label="Watch something new" isOpen={adding} onOpenChange={setAdding}>
        <div style={TOKENS} {...stylex.props(styles.sheet)}>
          <Heading level={2}>Seen lately</Heading>
          <ul {...stylex.props(styles.list)}>
            {FOUND.map(f => {
              const has = things.some(t => t.id === f.id);
              return (
                <li key={f.id} {...stylex.props(styles.found)}>
                  <span {...stylex.props(styles.tray)}><ThingArt art={f.id} size={64} /></span>
                  <span {...stylex.props(styles.rowText)}>
                    <span {...stylex.props(styles.name)}>{f.name}</span>
                    <span {...stylex.props(styles.sub)}>\${f.price} at {f.shop}</span>
                  </span>
                  <button type="button" disabled={has} {...stylex.props(styles.secondary)} onClick={() => { setThings(ts => [...ts, f]); setChosen(f.id); setAdding(false); }}>{has ? 'Watching' : 'Watch'}</button>
                </li>
              );
            })}
          </ul>
        </div>
      </BottomSheet>
    </div>
  );
}

const W = 398;
const H = 150;

/** Ninety days of prices. Everything under your line is filled. */
function Chart({thing, onAim, onSettled}: {thing: Thing; onAim: (n: number) => void; onSettled: (before: number) => void}) {
  const [low, high] = range(thing);
  const before = useRef(thing.target);
  const h = HISTORY[thing.id];
  const x = (i: number) => (i / (DAYS - 1)) * (W - 112);
  const y = (p: number) => H - ((p - low) / (high - low)) * H;
  const line = h.map((p, i) => (i === 0 ? \`M0 \${y(p).toFixed(1)}\` : \`H\${x(i).toFixed(1)}V\${y(p).toFixed(1)}\`)).join('');
  const area = \`\${line}L\${x(DAYS - 1)} 0H0z\`;
  const top = y(thing.target);
  const clamp = (n: number) => Math.min(high, Math.max(low + 1, Math.round(n)));
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onAim(clamp(high - ((e.clientY - r.top) / r.height) * (high - low)));
  };
  const key = (e: KeyboardEvent) => {
    const by = {ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10}[e.key];
    if (by === undefined) return;
    e.preventDefault();
    onAim(clamp(thing.target + by));
  };
  const id = \`kestrel-\${thing.id}\`;
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={\`Your price for \${thing.name}\`}
      aria-orientation="vertical"
      aria-valuemin={low + 1}
      aria-valuemax={high}
      aria-valuenow={thing.target}
      aria-valuetext={\`$\${thing.target}\`}
      {...stylex.props(styles.chart)}
      onPointerDown={e => { before.current = thing.target; e.currentTarget.setPointerCapture(e.pointerId); at(e); }}
      onPointerMove={e => { if (e.buttons === 1) at(e); }}
      onPointerUp={() => onSettled(before.current)}
      onKeyDown={key}
    >
      <svg viewBox={\`0 0 \${W} \${H}\`} preserveAspectRatio="none" aria-hidden="true" {...stylex.props(styles.plot)}>
        <defs><clipPath id={id}><rect y={top} width={W} height={H} /></clipPath></defs>
        <path d={area} fill="var(--under)" clipPath={\`url(#\${id})\`} />
        <path d={line} fill="none" stroke="var(--slate)" strokeWidth="2.500" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d={\`M0 \${top}H\${W}\`} stroke="var(--rust)" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden="true" {...stylex.props(styles.today)} style={{left: \`\${(x(DAYS - 1) / W) * 100}%\`, top: \`\${(y(thing.price) / H) * 100}%\`}} />
      <span aria-hidden="true" {...stylex.props(styles.handle)} style={{top: \`\${(top / H) * 100}%\`}}>\${thing.target}<svg width="9" height="18" viewBox="0 0 9 18"><path d="M1 6l3.500-4L8 6M1 12l3.500 4L8 12" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    </div>
  );
}

function Spark({thing}: {thing: Thing}) {
  const [low, high] = range(thing);
  const y = (p: number) => 28 - ((p - low) / (high - low)) * 28;
  const line = HISTORY[thing.id].filter((_, i) => i % 3 === 2).map((p, i) => (i === 0 ? \`M0 \${y(p).toFixed(1)}\` : \`H\${((i / 29) * 64).toFixed(1)}V\${y(p).toFixed(1)}\`)).join('');
  return (
    <svg width="66" height="30" viewBox="-1 -1 66 30" aria-hidden="true" {...stylex.props(styles.block)}>
      <path d={line} fill="none" stroke="var(--slate)" strokeWidth="1.800" strokeLinejoin="round" />
      <path d={\`M0 \${Math.min(28, Math.max(0, y(thing.target)))}H64\`} stroke="var(--rust)" strokeWidth="1.800" strokeDasharray="1 4" strokeLinecap="round" />
    </svg>
  );
}

/** The head of a kestrel, with the dark tear mark under its eye. */
function Mark({big = false}: {big?: boolean}) {
  return (
    <svg width={big ? 80 : 38} height={big ? 80 : 38} viewBox="0 0 40 40" aria-hidden="true" {...stylex.props(styles.block)}>
      <path d="M6 40Q2 20 12 10 22 0 32 9q5 5 4 12l-5-1q-3 9-3 20z" fill="#C8692B" /><path d="M9 14Q18 1 31 8.500 24 13 9 14z" fill="#4D6A85" />
      <path d="M22 20q6-3 9 0-2 9-3 20h-9q5-10 3-20z" fill="#F6E3C8" /><path d="M36.500 21l-6-4q-2 6 2 7l4 3z" fill="#2B343F" /><path d="M35 15l1.500 6-6-4z" fill="#F3BE3E" />
      <path d="M22 17q-3 9 0 15 3-6 2-14z" fill="#2B343F" /><circle cx="24" cy="15.500" r="4.400" fill="#F3BE3E" /><circle cx="24.300" cy="15.500" r="3" fill="#14181D" /><circle cx="25.300" cy="14.500" r=".9" fill="#fff" />
    </svg>
  );
}

function ThingArt({art, size}: {art: Art; size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" {...stylex.props(styles.block)}>
      {art === 'lamp' ? <><path d="M12 56h16v3H12z" fill="#8B95A0" /><path d="M19 57V26Q19 8 36 8q12 0 12 11" fill="none" stroke="#8B95A0" strokeWidth="3" /><path d="M36 32q0-14 12-14t12 14z" fill="#E08A35" /><path d="M42 33h12q-1 5-6 5t-6-5z" fill="#FFE49A" /></> : null}
      {art === 'kettle' ? <><path d="M20 24h24l5 30q0 3-3 3H18q-3 0-3-3z" fill="#47535F" /><path d="M20 24h24l1 6H19z" fill="#5D6B79" /><path d="M46 46q9 0 9-14 0-8 7-10" fill="none" stroke="#47535F" strokeWidth="4" strokeLinecap="round" /><path d="M16 46Q3 44 5 29t15-9" fill="none" stroke="#A6673B" strokeWidth="5" strokeLinecap="round" /><path d="M22 20h20v4H22z" fill="#6D7C8A" /><circle cx="32" cy="16" r="4" fill="#A6673B" /></> : null}
      {art === 'shelf' ? <><path d="M4 26h56v7H4z" fill="#8A5631" /><path d="M4 31h56v2H4z" fill="#6B3F21" /><path d="M9 33h6v20H9zM49 33h6v20h-6z" fill="#6B3F21" /><path d="M20 12h6v14h-6zM27 9h5v17h-5z" fill="#4D6A85" /><path d="M33 14l5-1.500L42 26h-5.500z" fill="#D9A441" /><path d="M47 18h9l-1.500 8h-6z" fill="#C2683C" /><path d="M51.500 18q-6-4-4-10 4 3 4 10 1-8 6-9 0 7-6 9z" fill="#4F8A53" /><path d="M21 44h22v9H21z" fill="#D3D9DE" /></> : null}
      {art === 'headphones' ? <><path d="M12 40V32q0-20 20-20t20 20v8" fill="none" stroke="#3F4852" strokeWidth="5" /><rect x="6" y="34" width="14" height="22" rx="7" fill="#C9B79C" /><rect x="44" y="34" width="14" height="22" rx="7" fill="#C9B79C" /><rect x="16" y="36" width="6" height="18" rx="3" fill="#3F4852" /><rect x="42" y="36" width="6" height="18" rx="3" fill="#3F4852" /></> : null}
      {art === 'chair' ? <><path d="M16 50 12 60M48 50l4 10" stroke="#7A4B2A" strokeWidth="4" strokeLinecap="round" /><path d="M18 8q14-5 28 0l2 30H16z" fill="#4E7A68" /><rect x="8" y="26" width="11" height="26" rx="5.500" fill="#3D6455" /><rect x="45" y="26" width="11" height="26" rx="5.500" fill="#3D6455" /><rect x="16" y="35" width="32" height="15" rx="5" fill="#5F907C" /></> : null}
      {art === 'boots' ? <><path d="M22 8h18v26q14 3 17 12v6H22z" fill="#7B4420" /><path d="M22 52h36v6H20v-6z" fill="#2F2620" /><path d="M22 8h18v6H22z" fill="#9B5C31" /><path d="M32 18h10M32 24h10M33 30h11" stroke="#F0D8A8" strokeWidth="2.200" strokeLinecap="round" /><path d="M18 14q-8 0-8-6h9z" fill="#5B3014" /></> : null}
      {art === 'tent' ? <><path d="M30 12 4 54h56z" fill="#E0A129" /><path d="M30 12 60 54H36z" fill="#B97A14" /><path d="M30 12 20 54h17z" fill="#33424F" /><path d="M30 12q-3 24-10 42l-6-2q12-18 16-40z" fill="#F5C65B" /><path d="M2 54h60" stroke="#5B8154" strokeWidth="3" strokeLinecap="round" /></> : null}
      {art === 'keyboard' ? <><rect x="3" y="20" width="58" height="27" rx="5" fill="#3B4550" /><g fill="#DCE2E7">{[0, 1, 2].map(r => [0, 1, 2, 3, 4, 5, 6].map(c => <rect key={\`\${r}\${c}\`} x={7 + c * 7.300} y={24 + r * 6.500} width="5.700" height="5" rx="1.200" fill={r === 0 && c === 0 ? '#E5722F' : undefined} />))}</g></> : null}
      {art === 'pan' ? <><path d="M40 40 60 56" stroke="#59636D" strokeWidth="7" strokeLinecap="round" /><circle cx="27" cy="28" r="22" fill="#59636D" /><circle cx="27" cy="28" r="17" fill="#39424B" /><path d="M20 28q2-9 10-7t6 9-9 7-7-9z" fill="#fff" /><circle cx="28" cy="28" r="4.500" fill="#F3B52E" /></> : null}
      {art === 'throw' ? <><path d="M10 14q22-8 44 0v30q-22-8-44 0z" fill="#B4513E" /><path d="M10 22q22-8 44 0v5q-22-8-44 0zM10 34q22-8 44 0v3q-22-8-44 0z" fill="#F2DDBE" /><path d="M12 44v9M20 42v9M28 41v9M36 41v9M44 42v9M52 44v9" stroke="#B4513E" strokeWidth="2.500" strokeLinecap="round" /></> : null}
      {art === 'moka' ? <><path d="M20 34h24l5 22H15z" fill="#9BA6B0" /><path d="M22 34h20l-3-6H25z" fill="#6D7983" /><path d="M18 10h26l-5 18H25z" fill="#B7C1C9" /><path d="M18 10l-6 5 8 2z" fill="#B7C1C9" /><path d="M43 14h10v16l-5 2V20h-6z" fill="#2C3238" /><path d="M26 6h10v4H26z" fill="#2C3238" /></> : null}
    </svg>
  );
}

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain'},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  block: {display: 'block', flexShrink: 0},
  sheet: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '8px', paddingBottom: '8px'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '36px', paddingTop: '56px', textAlign: 'center'},
  emptyText: {margin: 0, fontSize: '16px', lineHeight: '23px', color: 'var(--color-text-secondary)'},
  iconButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: 0, flexShrink: 0, borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', cursor: 'pointer', ...focus},
  primary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '22px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '17px', fontWeight: 650, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.98)'}, opacity: {default: 1, ':disabled': 0.45}, ...focus},
  secondary: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '50px', paddingInline: '18px', borderWidth: 0, borderRadius: '16px', backgroundColor: 'var(--color-background-muted)', color: 'inherit', fontSize: '16px', fontWeight: 600, cursor: 'pointer', ...focus},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '16px', zIndex: 5, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '16px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flex: 1, minWidth: 0, paddingBlock: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '12px', backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  pad: {paddingBottom: '84px'},
  hero: {flexShrink: 0, backgroundColor: 'var(--panel)'},
  bar: {display: 'flex', alignItems: 'center', gap: '10px', height: '56px', paddingInlineStart: '16px', paddingInlineEnd: '8px'},
  brand: {flex: 1, margin: 0, fontSize: '19px', fontWeight: 700, letterSpacing: '-0.01em'},
  plus: {color: 'var(--rust)'},
  lead: {display: 'flex', alignItems: 'center', gap: '14px', paddingInlineStart: '16px', paddingInlineEnd: '8px', paddingBottom: '10px'},
  leadText: {flex: 1, minWidth: 0},
  leadName: {margin: 0, fontSize: '18px', lineHeight: '24px', fontWeight: 600},
  leadPrice: {display: 'flex', alignItems: 'baseline', gap: '8px', margin: 0, fontSize: '40px', lineHeight: '46px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  leadShop: {fontSize: '16px', fontWeight: 400, letterSpacing: 0, color: 'var(--color-text-secondary)'},
  chart: {position: 'relative', height: '150px', marginBlock: '10px', touchAction: 'none', userSelect: 'none', cursor: 'ns-resize', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-2px'},
  plot: {position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible'},
  today: {position: 'absolute', width: '14px', height: '14px', marginInlineStart: '-7px', marginTop: '-7px', borderRadius: '50%', backgroundColor: 'var(--slate)', boxShadow: '0 0 0 3px var(--panel)'},
  handle: {position: 'absolute', right: '10px', display: 'flex', alignItems: 'center', gap: '6px', height: '38px', marginTop: '-19px', paddingInline: '12px', borderRadius: '19px', backgroundColor: 'var(--fill)', color: 'var(--on-fill)', fontSize: '16px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', boxShadow: '0 2px 8px rgba(60, 24, 4, 0.3)'},
  verdict: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '64px', paddingInline: '16px'},
  verdictText: {flex: 1, margin: 0, fontSize: '15px', lineHeight: '20px'},
  short: {minHeight: '46px', paddingInline: '16px', fontSize: '16px'},
  promise: {display: 'flex', alignItems: 'center', gap: '7px', fontSize: '15px', fontWeight: 650, color: 'var(--rust)', whiteSpace: 'nowrap'},
  h2: {margin: 0, paddingInline: '16px', paddingTop: '16px', paddingBottom: '4px', fontSize: '18px', lineHeight: '24px', fontWeight: 700, letterSpacing: '-0.01em'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', width: '100%', height: '70px', paddingInline: '16px', paddingBlock: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-3px'},
  rowOn: {backgroundColor: 'var(--color-overlay-hover)'},
  tray: {display: 'block', flexShrink: 0},
  rowText: {display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0},
  name: {fontSize: '16px', lineHeight: '21px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  price: {width: '46px', textAlign: 'end', fontSize: '17px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  good: {color: 'var(--good)', fontWeight: 650},
  found: {display: 'flex', alignItems: 'center', gap: '14px', height: '84px'},
});
`;export{e as default};