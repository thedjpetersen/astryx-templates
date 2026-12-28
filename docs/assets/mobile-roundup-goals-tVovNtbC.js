var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tidejar — Round-Up Goals. Every purchase drops a coin; you choose the jar.
 *
 * Frame: header with the week's total · shelf of three jars · multiplier · purchases.
 * Responsive contract: the shelf is three equal columns at any width; from 480px a
 *   centered 430px column. Only the purchases scroll, so jars stay in reach.
 * Container policy: jars stand on a tinted shelf, purchases are plain rows.
 * Fixture policy: eight purchases, 400 cents of round-ups, dates counted from July 4, 2026.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

const THEME = {
  '--shelf': 'light-dark(#E4F1F6, #16262F)',
  '--plank': 'light-dark(#8F6239, #6B4A2D)',
  '--plank-edge': 'light-dark(#734B27, #503519)',
  '--glass': 'light-dark(rgba(255,255,255,0.72), rgba(255,255,255,0.09))',
  '--glass-line': 'light-dark(#6E94A3, #8FB2C0)',
  '--trip': 'light-dark(#CC4127, #FF8B73)',
  '--trip-ink': 'light-dark(#FFFFFF, #3B0F06)',
  '--trip-deep': 'light-dark(#A5311B, #D9634B)',
  '--cushion': 'light-dark(#1B7F79, #58CFC6)',
  '--cushion-ink': 'light-dark(#FFFFFF, #04302C)',
  '--cushion-deep': 'light-dark(#0F625D, #2FA39A)',
  '--camera': 'light-dark(#F2B01E, #FFCE5C)',
  '--camera-ink': 'light-dark(#38270A, #38270A)',
  '--camera-deep': 'light-dark(#CC8E07, #D9A62E)',
  '--color-accent': 'light-dark(#14566B, #8FD3EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #062631)',
} as CSSProperties;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type JarId = 'trip' | 'cushion' | 'camera';

interface Jar {
  id: JarId;
  name: string;
  goal: number;
  /** Steady weekly transfer, before any coins. */
  weekly: number;
}

const JARS: Jar[] = [
  {id: 'trip', name: 'Japan trip', goal: 1200, weekly: 38},
  {id: 'cushion', name: 'Rainy day', goal: 500, weekly: 22},
  {id: 'camera', name: 'Camera', goal: 900, weekly: 15},
];
const BALANCES: Record<JarId, number> = {trip: 780, cushion: 410, camera: 315};

interface Purchase {
  id: string;
  shop: string;
  day: string;
  price: string;
  cents: number;
}

const PURCHASES: Purchase[] = [
  {id: 'p1', shop: 'Blue Lantern Coffee', day: 'Today', price: '$4.38', cents: 62},
  {id: 'p2', shop: 'Corner Grocer', day: 'Today', price: '$23.17', cents: 83},
  {id: 'p3', shop: 'City Rail', day: 'Yesterday', price: '$2.55', cents: 45},
  {id: 'p4', shop: 'Paper & Pine', day: 'Yesterday', price: '$11.71', cents: 29},
  {id: 'p5', shop: 'Sora Ramen', day: 'Thursday', price: '$17.06', cents: 94},
  {id: 'p6', shop: 'Fern Pharmacy', day: 'Wednesday', price: '$8.48', cents: 52},
  {id: 'p7', shop: 'Dockside Books', day: 'Tuesday', price: '$14.65', cents: 35},
];
const START: Record<string, JarId> = {p1: 'trip', p2: 'trip', p3: 'cushion', p4: 'camera', p5: 'trip', p6: 'cushion', p7: 'camera'};

const TODAY = Date.UTC(2026, 6, 4);
const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function arrival(remaining: number, perWeek: number): string {
  if (remaining <= 0) return 'Reached';
  const date = new Date(TODAY + Math.ceil((remaining * 7) / perWeek) * DAY);
  const label = \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\`;
  return date.getUTCFullYear() === 2026 ? label : \`\${label}, \${date.getUTCFullYear()}\`;
}

const money = (cents: number) => (cents < 100 ? \`\${cents}¢\` : \`$\${(cents / 100).toFixed(2)}\`);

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

const bob = stylex.keyframes({
  '0%': {transform: 'none'},
  '35%': {transform: 'translateY(5px) scale(1.03, 0.96)'},
  '70%': {transform: 'translateY(-4px)'},
  '100%': {transform: 'none'},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '20px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  week: {fontSize: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', paddingInlineEnd: '8px'},
  shelf: {position: 'relative', flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', paddingInline: '10px', paddingTop: '8px', backgroundColor: 'var(--shelf)'},
  plank: {position: 'absolute', insetInline: 0, bottom: 0, height: '74px', backgroundColor: 'var(--plank)', borderTopWidth: '5px', borderTopStyle: 'solid', borderTopColor: 'var(--plank-edge)'},
  jar: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', borderRadius: '24px'},
  jarArt: {display: 'block', width: '100%', height: 'auto'},
  jarTarget: {animationName: {default: bob, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '520ms'},
  jarHover: {transform: 'scale(1.06)'},
  jarText: {height: '66px', paddingTop: '10px', textAlign: 'center', color: '#FFFFFF'},
  jarName: {display: 'block', fontSize: '15px', lineHeight: '20px', fontWeight: 600},
  jarDate: {display: 'block', fontSize: '15px', lineHeight: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  water: {transitionProperty: 'transform', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  boost: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexShrink: 0, minHeight: '68px', paddingInline: '20px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  row: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '72px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  rowOn: {backgroundColor: 'var(--color-background-muted)'},
  coin: {position: 'relative', display: 'grid', placeItems: 'center', width: '64px', height: '64px', flexShrink: 0, touchAction: 'none', borderRadius: '50%', cursor: 'grab', userSelect: 'none'},
  coinFace: {display: 'grid', placeItems: 'center', width: '54px', height: '54px', borderRadius: '50%', fontSize: '15px', fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', boxShadow: 'inset 0 0 0 3px rgba(255,255,255,0.32), 0 2px 0 rgba(0,0,0,0.22)', transitionProperty: 'background-color, transform', transitionDuration: '180ms'},
  coinUp: {transform: 'translateY(-3px) scale(1.08)'},
  trip: {backgroundColor: 'var(--trip)', color: 'var(--trip-ink)'},
  cushion: {backgroundColor: 'var(--cushion)', color: 'var(--cushion-ink)'},
  camera: {backgroundColor: 'var(--camera)', color: 'var(--camera-ink)'},
  hint: {position: 'absolute', insetInline: 0, top: '-2px', zIndex: 2, textAlign: 'center', fontSize: '15px', fontWeight: 600, color: 'var(--color-text-primary)'},
  big: {fontSize: '44px', lineHeight: '48px', fontWeight: 700, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  detail: {display: 'grid', gridTemplateColumns: '116px 1fr', gap: '18px', alignItems: 'center'},
});

const COIN = {trip: styles.trip, cushion: styles.cushion, camera: styles.camera};

// ---------------------------------------------------------------------------
// JAR
// ---------------------------------------------------------------------------

function Emblem({id}: {id: JarId}) {
  const stroke = {fill: 'none', stroke: '#2B2A26', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;
  if (id === 'trip') return <path d="M-14-10c9 4 19 4 28 0M-11-2h22M-8-7v18M8-7v18" {...stroke} />;
  if (id === 'cushion') return <path d="M-14 1a14 13 0 0 1 28 0ZM0-12v-2M0 1v9a4 4 0 0 1-8 0" {...stroke} />;
  return (
    <g {...stroke}>
      <path d="M-14-6h7l3-5H4l3 5h7V11h-28Z" />
      <circle cy="2" r="5" />
    </g>
  );
}

const JAR_BODY = 'M28 30h64c0 10 18 13 18 33v80a15 15 0 0 1-15 15H25a15 15 0 0 1-15-15V63c0-20 18-23 18-33Z';

function JarArt({jar, share, coins}: {jar: Jar; share: number; coins: number}) {
  const level = 154 - Math.min(1, share) * 112;
  return (
    <svg viewBox="0 0 120 162" aria-hidden {...stylex.props(styles.jarArt)}>
      <clipPath id={\`tidejar-\${jar.id}\`}>
        <path d={JAR_BODY} />
      </clipPath>
      <path d={JAR_BODY} fill="var(--glass)" />
      <g clipPath={\`url(#tidejar-\${jar.id})\`}>
        <g {...stylex.props(styles.water)} style={{transform: \`translateY(\${level}px)\`}}>
          {Array.from({length: Math.min(6, coins)}, (_, i) => (
            <circle key={i} cx={24 + ((i * 47) % 78)} cy={-3 + (i % 2) * 3} r="7.5" fill={\`var(--\${jar.id})\`} stroke={\`var(--\${jar.id}-deep)\`} strokeWidth="2.5" />
          ))}
          <path d="M-20 4c12-8 24-8 36 0s24 8 36 0 24-8 36 0 24 8 36 0 24-8 36 0v170H-20Z" fill={\`var(--\${jar.id}-deep)\`} opacity="0.55" />
          <path d="M-20 9c12 7 24 7 36 0s24-7 36 0 24 7 36 0 24-7 36 0 24 7 36 0v170H-20Z" fill={\`var(--\${jar.id})\`} />
        </g>
      </g>
      <path d={JAR_BODY} fill="none" stroke="var(--glass-line)" strokeWidth="3" />
      <path d="M20 68v44" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
      <rect x="22" y="14" width="76" height="17" rx="6" fill="#3E4A50" />
      <path d="M32 18v9M43 18v9M54 18v9M65 18v9M76 18v9M87 18v9" stroke="#5C6B73" strokeWidth="3" />
      <rect x="35" y="84" width="50" height="46" rx="5" fill="#FFF9EC" />
      <g transform="translate(60 106)">
        <Emblem id={jar.id} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

interface Drag {
  id: string;
  dx: number;
  dy: number;
  over: JarId | null;
}

export default function MobileRoundupGoalsTemplate() {
  const [routes, setRoutes] = useState(START);
  const [boost, setBoost] = useState('1');
  const [topUps, setTopUps] = useState<Record<JarId, number>>({trip: 0, cushion: 0, camera: 0});
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [openJar, setOpenJar] = useState<JarId | null>(null);
  const [landed, setLanded] = useState<{jar: JarId; seq: number} | null>(null);
  const jarRefs = useRef<Partial<Record<JarId, HTMLButtonElement | null>>>({});
  const origin = useRef({x: 0, y: 0, isMoved: false});
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const times = Number(boost);
  const total = PURCHASES.reduce((sum, p) => sum + p.cents, 0) * times;
  const coinCents = (id: JarId) => PURCHASES.reduce((sum, p) => sum + (routes[p.id] === id ? p.cents : 0), 0) * times;
  const reachedOn = (jar: Jar) => arrival(jar.goal - BALANCES[jar.id] - topUps[jar.id], jar.weekly + coinCents(jar.id) / 100);

  const send = (purchaseId: string, jarId: JarId) => {
    setHeld(null);
    if (routes[purchaseId] === jarId) return;
    const before = routes;
    const purchase = PURCHASES.find(p => p.id === purchaseId);
    const jar = JARS.find(j => j.id === jarId);
    if (!purchase || !jar) return;
    setRoutes({...routes, [purchaseId]: jarId});
    setLanded({jar: jarId, seq: (landed?.seq ?? 0) + 1});
    setToast({text: \`\${money(purchase.cents * times)} went to \${jar.name}\`, undo: () => setRoutes(before)});
  };

  const jarAt = (x: number, y: number): JarId | null => {
    for (const jar of JARS) {
      const box = jarRefs.current[jar.id]?.getBoundingClientRect();
      if (box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return jar.id;
    }
    return null;
  };
  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    origin.current = {x: event.clientX, y: event.clientY, isMoved: false};
  };
  const onMove = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - origin.current.x;
    const dy = event.clientY - origin.current.y;
    if (!origin.current.isMoved && Math.hypot(dx, dy) < 6) return;
    origin.current.isMoved = true;
    setHeld(null);
    setDrag({id, dx, dy, over: jarAt(event.clientX, event.clientY)});
  };
  const onUp = () => {
    if (drag?.over) send(drag.id, drag.over);
    setDrag(null);
  };

  const jar = JARS.find(j => j.id === openJar);
  const heldPurchase = PURCHASES.find(p => p.id === held);
  const flying = drag ? PURCHASES.find(p => p.id === drag.id) : undefined;

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)} style={{backgroundColor: 'var(--shelf)'}}>
          <div {...stylex.props(styles.grow)}>
            <Heading level={1} style={{fontSize: 22}}>Tidejar</Heading>
          </div>
          <span {...stylex.props(styles.week)}>{money(total)} this week</span>
        </header>

        <section aria-label="Your jars" {...stylex.props(styles.shelf)}>
          <span {...stylex.props(styles.plank)} />
          {heldPurchase ? <span {...stylex.props(styles.hint)}>{\`Tap a jar for the \${money(heldPurchase.cents * times)}\`}</span> : null}
          {JARS.map(j => {
            const share = (BALANCES[j.id] + topUps[j.id]) / j.goal;
            const count = PURCHASES.filter(p => routes[p.id] === j.id).length;
            const isLanding = landed?.jar === j.id;
            return (
              <button
                key={j.id}
                ref={node => {
                  jarRefs.current[j.id] = node;
                }}
                type="button"
                aria-label={held ? \`Send to \${j.name}\` : \`\${j.name}, \${Math.round(share * 100)} percent full, arrives \${reachedOn(j)}\`}
                {...stylex.props(styles.press, styles.jar)}
                onClick={() => (held ? send(held, j.id) : setOpenJar(j.id))}>
                <span
                  key={isLanding ? landed.seq : 0}
                  {...stylex.props(styles.jarArt, isLanding && styles.jarTarget, drag?.over === j.id && styles.jarHover)}>
                  <JarArt jar={j} share={share} coins={count} />
                </span>
                <span {...stylex.props(styles.jarText)}>
                  <span {...stylex.props(styles.jarName)}>{j.name}</span>
                  <span {...stylex.props(styles.jarDate)}>{reachedOn(j)}</span>
                </span>
              </button>
            );
          })}
        </section>

        <div {...stylex.props(styles.boost)}>
          <Heading level={2} style={{fontSize: 17}}>Round up</Heading>
          <SegmentedControl label="Round up multiplier" value={boost} onChange={setBoost} style={{height: 44, width: 204}} layout="fill">
            {['1', '2', '3'].map(n => (
              <SegmentedControlItem key={n} value={n} label={\`\${n}×\`} style={{height: 38}} />
            ))}
          </SegmentedControl>
        </div>

        <div {...stylex.props(styles.scroll)} style={{overflow: drag ? 'visible' : undefined, zIndex: drag ? 5 : undefined}}>
          <ul {...stylex.props(styles.list)}>
            {PURCHASES.map(p => {
              const isHeld = held === p.id;
              const isDragged = drag?.id === p.id;
              const target = JARS.find(j => j.id === routes[p.id]);
              return (
                <li key={p.id} {...stylex.props(styles.row, isHeld && styles.rowOn)}>
                  <div {...stylex.props(styles.grow)}>
                    <p {...stylex.props(styles.title)}>{p.shop}</p>
                    <p {...stylex.props(styles.sub)}>
                      {p.day}, {p.price}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={isHeld}
                    aria-label={\`\${money(p.cents * times)} from \${p.shop}, going to \${target?.name ?? ''}. Move it\`}
                    {...stylex.props(styles.press, styles.coin)}
                    style={isDragged ? {opacity: 0.25} : undefined}
                    onPointerDown={onDown}
                    onPointerMove={event => onMove(event, p.id)}
                    onPointerUp={onUp}
                    onPointerCancel={() => setDrag(null)}
                    onClick={() => {
                      if (origin.current.isMoved) {
                        origin.current.isMoved = false;
                        return;
                      }
                      setHeld(isHeld ? null : p.id);
                    }}>
                    <span {...stylex.props(styles.coinFace, COIN[routes[p.id]], isHeld && styles.coinUp)}>{money(p.cents * times)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {drag && flying ? (
          <span
            aria-hidden
            {...stylex.props(styles.coinFace, COIN[routes[flying.id]])}
            style={{position: 'fixed', left: origin.current.x + drag.dx - 32, top: origin.current.y + drag.dy - 40, width: 64, height: 64, zIndex: 50, pointerEvents: 'none', transition: 'none'}}>
            {money(flying.cents * times)}
          </span>
        ) : null}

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

        <BottomSheet label={jar?.name ?? 'Jar'} isOpen={jar !== undefined} onOpenChange={() => setOpenJar(null)} height="hug" style={{maxWidth: 430}}>
          {jar ? (
            <div {...stylex.props(styles.sheet)}>
              <div {...stylex.props(styles.detail)}>
                <JarArt jar={jar} share={(BALANCES[jar.id] + topUps[jar.id]) / jar.goal} coins={0} />
                <div>
                  <Heading level={2}>{jar.name}</Heading>
                  <span {...stylex.props(styles.big)}>\${BALANCES[jar.id] + topUps[jar.id]}</span>
                  <p {...stylex.props(styles.sub)}>of \${jar.goal.toLocaleString('en-US')}</p>
                </div>
              </div>
              <p {...stylex.props(styles.title)}>
                {reachedOn(jar) === 'Reached' ? 'You made it. The jar is full.' : \`Full by \${reachedOn(jar)}, at $\${jar.weekly} a week plus \${money(coinCents(jar.id))} in coins.\`}
              </p>
              <Button
                label="Add $25 now"
                variant="primary"
                isDisabled={reachedOn(jar) === 'Reached'}
                style={{height: 50, fontSize: 17}}
                onClick={() => {
                  const before = topUps;
                  setTopUps({...topUps, [jar.id]: topUps[jar.id] + 25});
                  setOpenJar(null);
                  setLanded({jar: jar.id, seq: (landed?.seq ?? 0) + 1});
                  setToast({text: \`$25 added to \${jar.name}\`, undo: () => setTopUps(before)});
                }}
              />
            </div>
          ) : null}
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};