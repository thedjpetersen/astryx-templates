var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Larkpay: hold to send, and a lark carries the money across the wire.
 *
 * Frame: header, a scene with two windows joined by a wire, the transfer's rows,
 *   and a dock with the hold button that becomes Done and Send again.
 * Responsive contract: the scene scales with the column. From 480px up the column
 *   stays 430px wide and centered.
 * Container policy: the scene is an illustration with its own day and evening
 *   colors; rows below are flat on Astryx surface tokens.
 * Fixture policy: $248.00 from a balance of $1,362.60, in cents. Feathers come
 *   from a fixed fan of angles, and the count-down is stepped by a timer.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';

const THEME = {
  '--color-accent': 'light-dark(#C63A1C, #FF9B7F)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B0D02)',
  '--sky': 'light-dark(#CDE7F5, #13293B)',
  '--sky-after': 'light-dark(#FFD9A6, #45283A)',
  '--hill': 'light-dark(#A9D0C0, #1D4038)',
  '--hill-near': 'light-dark(#7FB59F, #163229)',
  '--sun': 'light-dark(#FFF3D1, #F3E3B4)',
  '--wall-you': 'light-dark(#F7F1E6, #3A4654)',
  '--wall-them': 'light-dark(#EDF3F6, #44505E)',
  '--trim': 'light-dark(#22384A, #0A141D)',
  '--ink': 'light-dark(#152733, #FFFFFF)',
  '--lark': '#E8502C',
  '--lark-dark': '#B5371A',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;

const AMOUNT = 24800;
const BALANCE = 136260;
const HOLD_MS = 900;
const FLY_MS = 1500;
const money = (cents: number) => \`$\${(cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2})}\`;

type Phase = 'ready' | 'flying' | 'landed';

/** Feathers fan out from the landing spot: angle, reach, size, color. */
const FEATHERS = Array.from({length: 26}, (_, i) => {
  const angle = Math.PI * (1.02 + (i / 25) * 0.96);
  const reach = 88 + ((i * 47) % 92);
  return {
    x: Math.round(Math.cos(angle) * reach * 1.25),
    y: Math.round(Math.sin(angle) * reach),
    turn: (i * 83) % 360,
    size: 0.7 + ((i * 13) % 5) * 0.13,
    delay: (i * 29) % 160,
    color: ['#E8502C', '#F4B02E', '#2F8FB8', '#FFFFFF', '#3E9A6D'][i % 5],
  };
});

// ---------------------------------------------------------------------------
// MOTION
// ---------------------------------------------------------------------------

const flight = stylex.keyframes({
  '0%': {transform: 'translate(122px, 236px) rotate(0deg)'},
  '10%': {transform: 'translate(118px, 242px) rotate(-6deg)'},
  '34%': {transform: 'translate(158px, 196px) rotate(-20deg)'},
  '50%': {transform: 'translate(192px, 184px) rotate(-6deg)'},
  '66%': {transform: 'translate(222px, 190px) rotate(10deg)'},
  '82%': {transform: 'translate(248px, 214px) rotate(16deg)'},
  '94%': {transform: 'translate(262px, 241px) rotate(-4deg)'},
  '100%': {transform: 'translate(260px, 237px) rotate(0deg)'},
});
const flap = stylex.keyframes({'0%, 100%': {transform: 'scaleY(1)'}, '50%': {transform: 'scaleY(-0.7)'}});
const land = stylex.keyframes({from: {opacity: 0, transform: 'translate(0, -120px)'}, '70%': {opacity: 1, transform: 'translate(0, 5px)'}, to: {opacity: 1, transform: 'none'}});
const sing = stylex.keyframes({'0%, 100%': {transform: 'none'}, '50%': {transform: 'translateY(-4px)'}});
const drift = stylex.keyframes({
  '0%': {transform: 'translate(0, 0) rotate(0deg)', opacity: 0},
  '12%': {opacity: 1},
  '55%': {transform: 'translate(var(--fx), var(--fy)) rotate(var(--ft))', opacity: 1},
  '100%': {transform: 'translate(calc(var(--fx) * 1.12), calc(var(--fy) + 150px)) rotate(calc(var(--ft) + 160deg))', opacity: 0},
});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  block: {display: 'block', flexShrink: 0},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  scene: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--sky)', color: 'var(--ink)', transitionProperty: 'background-color', transitionDuration: '900ms'},
  sceneAfter: {backgroundColor: 'var(--sky-after)'},
  sceneArt: {display: 'block', width: '100%', height: 'auto', overflow: 'visible', fontFamily: 'var(--font-family-body)'},
  headline: {position: 'absolute', insetInline: 0, top: '16px', textAlign: 'center'},
  amount: {margin: 0, fontSize: '60px', lineHeight: '64px', fontWeight: 750, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  status: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 600},
  bird: {transform: 'translate(122px, 236px)', transitionProperty: 'transform', transitionDuration: '300ms', transitionTimingFunction: 'cubic-bezier(0.3, 1.6, 0.5, 1)'},
  birdCrouch: {transform: 'translate(122px, 242px) scale(1.06, 0.84)', transitionDuration: '900ms', transitionTimingFunction: 'ease-out'},
  birdFly: {animationName: flight, animationDuration: '1500ms', animationTimingFunction: 'ease-in-out', animationFillMode: 'forwards'},
  birdThere: {transform: 'translate(260px, 237px)'},
  wing: {transformOrigin: '-4px -20px'},
  wingFlap: {animationName: flap, animationDuration: '190ms', animationIterationCount: 'infinite'},
  friend: {animationName: {default: land, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '620ms', animationFillMode: 'backwards', animationTimingFunction: 'ease-out'},
  sing: {animationName: {default: sing, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '900ms', animationIterationCount: 'infinite'},
  feather: {display: {default: 'inline', '@media (prefers-reduced-motion: reduce)': 'none'}, animationName: drift, animationDuration: '2600ms', animationFillMode: 'both', animationTimingFunction: 'cubic-bezier(0.15, 0.7, 0.4, 1)'},
  rows: {paddingInline: '20px', paddingTop: '4px'},
  row: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '62px', borderBottomWidth: {default: '1px', ':last-child': 0}, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  value: {textAlign: 'end', fontSize: '17px', lineHeight: '23px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  valueBig: {fontSize: '20px', fontWeight: 700},
  dock: {flexShrink: 0, paddingInline: '16px', paddingTop: '12px', paddingBottom: 'max(10px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  hold: {position: 'relative', display: 'grid', placeItems: 'center', width: '100%', height: '68px', overflow: 'hidden', borderRadius: '34px', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontSize: '19px', fontWeight: 650, textAlign: 'center', userSelect: 'none', touchAction: 'none', transform: {default: 'none', ':active': 'scale(0.985)'}},
  holdFill: {position: 'absolute', inset: 0, transform: 'scaleX(0)', transformOrigin: 'left', backgroundColor: 'rgba(0,0,0,0.26)', transitionProperty: 'transform', transitionDuration: '220ms', transitionTimingFunction: 'ease-out'},
  holdOn: {transform: 'scaleX(1)', transitionDuration: '900ms', transitionTimingFunction: 'linear'},
  holdText: {position: 'relative'},
  link: {display: 'block', width: '100%', height: '48px', borderRadius: '16px', textAlign: 'center', fontSize: '16px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  linkNote: {display: 'grid', placeItems: 'center'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
});

// ---------------------------------------------------------------------------
// BIRDS
// ---------------------------------------------------------------------------

/** Feet at the origin, facing right. */
function Lark({color, dark, isFlapping, isSinging, tag}: {color: string; dark: string; isFlapping?: boolean; isSinging?: boolean; tag?: string}) {
  return (
    <g>
      {isFlapping === true ? null : <path d="M-5 0v-9M4 0v-9" stroke="#3A2A1A" strokeWidth="2.600" strokeLinecap="round" />}
      <path d="M-20-22-44-30l2 8-8 1 9 6-3 6 26-3Z" fill={dark} />
      <path d="M-26-22C-26-40-10-46 4-46c4-10 13-15 23-12 9 3 13 11 11 19C35-16 20-6 2-6c-16 0-28-6-28-16Z" fill={color} />
      <path d="M22-26C18-12 10-7 0-6c12 1 32-6 36-28-4 5-9 7-14 8Z" fill="#FFE9CF" />
      <path d={isSinging === true ? 'M37-52l15-6-12 11ZM38-44l14 4-15 2Z' : 'M38-50l14 5-14 4Z'} fill="#F4B02E" />
      <path d="M12-56c-4-6-9-7-14-6 5 2 7 5 8 10Z" fill={dark} />
      <circle cx="28" cy="-47" r="3" fill="#1B120C" />
      <circle cx="29" cy="-48" r="1" fill="#fff" />
      <g {...stylex.props(styles.wing, isFlapping === true && styles.wingFlap)}>
        <path d={isFlapping === true ? 'M12-28C4-58-14-76-38-82c2 16-2 26-2 34 0 14 14 26 30 28Z' : 'M14-32C6-14-10-10-30-14c6-4 6-8 10-14 6-8 20-12 34-4Z'} fill={dark} />
      </g>
      {tag != null ? (
        <g transform={isFlapping === true ? 'translate(2 6)' : 'translate(2 0)'}>
          <path d="M0-4v14" stroke="var(--trim)" strokeWidth="2" />
          <rect x="-30" y="9" width="60" height="24" rx="6" fill="#FFFFFF" />
          <text y="26" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1B120C">
            {tag}
          </text>
        </g>
      ) : null}
    </g>
  );
}

function Window({x, wall, name, children}: {x: number; wall: string; name: string; children: React.ReactNode}) {
  return (
    <g transform={\`translate(\${x} 0)\`}>
      <path d="M-46 398V170L0 134l46 36v228Z" fill={wall} />
      <path d="M-56 176 0 130l56 46" fill="none" stroke="var(--trim)" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="-28" y="186" width="56" height="66" rx="28" fill="#FFD778" />
      <svg x="-28" y="186" width="56" height="66" viewBox="0 0 56 66">
        <defs>
          <clipPath id={\`larkpay-\${name}\`}>
            <rect width="56" height="66" rx="28" />
          </clipPath>
        </defs>
        <g clipPath={\`url(#larkpay-\${name})\`}>{children}</g>
      </svg>
      <rect x="-28" y="186" width="56" height="66" rx="28" fill="none" stroke="var(--trim)" strokeWidth="5" />
      <path d="M-36 254h72" stroke="var(--trim)" strokeWidth="7" strokeLinecap="round" />
      <text y="286" textAnchor="middle" fontSize="17" fontWeight="650" fill="var(--ink)">
        {name}
      </text>
    </g>
  );
}

function Scene({phase, isHolding, showsFeathers}: {phase: Phase; isHolding: boolean; showsFeathers: boolean}) {
  const isLanded = phase === 'landed';
  return (
    <svg viewBox="0 0 390 372" role="img" aria-label={isLanded ? 'The lark has landed at Maya’s window' : 'A lark waits on the wire between your window and Maya’s'} {...stylex.props(styles.sceneArt)}>
      <defs>
        <clipPath id="larkpay-scene">
          <rect width="390" height="372" />
        </clipPath>
      </defs>
      <g clipPath="url(#larkpay-scene)">
        <circle cx="196" cy={isLanded ? 262 : 214} r="54" fill="var(--sun)" />
        <path d="M-10 330q70-58 150-34t120-14 140 20v80H-10Z" fill="var(--hill)" />
        <path d="M-10 352q90-36 190-14t220-10v60H-10Z" fill="var(--hill-near)" />
        <Window x={42} wall="var(--wall-you)" name="You">
          <path d="M8 66c0-14 8-20 20-20s20 6 20 20Z" fill="#2F6F8F" />
          <circle cx="28" cy="32" r="12" fill="#C78B62" />
          <path d="M14 32c-1-12 6-17 14-17s15 5 14 17c-4-3-6-6-7-9-6 5-14 5-21 9Z" fill="#2A1A14" />
          <path d="M24 33h.1M32 33h.1" stroke="#1B120C" strokeWidth="2.600" strokeLinecap="round" />
          <path d="M25 38q3 2.500 6 0" stroke="#1B120C" strokeWidth="1.800" strokeLinecap="round" fill="none" />
        </Window>
        <Window x={348} wall="var(--wall-them)" name="Maya">
          <circle cx="28" cy="27" r="19" fill="#1E1512" />
          <path d="M8 68c0-14 8-20 20-20s20 6 20 20Z" fill="#8A3F7C" />
          <circle cx="28" cy="33" r="12" fill="#8D5A3B" />
          <path d="M16 30c2-9 7-12 12-12s10 3 12 12c-7-5-17-5-24 0Z" fill="#1E1512" />
          <path d={isLanded ? 'M22 33q2-2.500 4 0M30 33q2-2.500 4 0' : 'M24 33h.1M32 33h.1'} stroke="#120C0A" strokeWidth={isLanded ? 2 : 2.6} strokeLinecap="round" fill="none" />
          <path d={isLanded ? 'M23 37q5 7 10 0Z' : 'M25 38q3 2.500 6 0'} stroke="#120C0A" strokeWidth="1.800" strokeLinecap="round" fill={isLanded ? '#FFFFFF' : 'none'} />
        </Window>
        <path d="M70 226q126 26 250 0" fill="none" stroke="var(--trim)" strokeWidth="3.500" strokeLinecap="round" />
      </g>
      {isLanded ? (
        <g>
          {[
            {x: 196, y: 239, color: '#2F8FB8', dark: '#1E6B8D', delay: 180},
            {x: 144, y: 238, color: '#F4B02E', dark: '#C98610', delay: 420},
          ].map(b => (
            <g key={b.x} transform={\`translate(\${b.x} \${b.y}) scale(0.74)\`}>
              <g {...stylex.props(styles.friend)} style={{animationDelay: \`\${b.delay}ms\`}}>
                <g {...stylex.props(styles.sing)} style={{animationDelay: \`\${b.delay}ms\`}}>
                  <Lark color={b.color} dark={b.dark} isSinging />
                </g>
              </g>
            </g>
          ))}
        </g>
      ) : null}
      <g {...stylex.props(styles.bird, isHolding && styles.birdCrouch, phase === 'flying' && styles.birdFly, isLanded && styles.birdThere)}>
        <g transform="scale(0.9)">
          <Lark color="var(--lark)" dark="var(--lark-dark)" isFlapping={phase === 'flying'} isSinging={isLanded} tag={isLanded ? undefined : '$248'} />
        </g>
      </g>
      {showsFeathers ? (
        <g transform="translate(260 206)">
          {FEATHERS.map((f, i) => (
            <g key={i} {...stylex.props(styles.feather)} style={{'--fx': \`\${f.x * 0.9 - 54}px\`, '--fy': \`\${f.y}px\`, '--ft': \`\${f.turn}deg\`, animationDelay: \`\${f.delay}ms\`} as CSSProperties}>
              <path d="M0-13C8-7 7 5 0 13-7 5-8-7 0-13ZM0-6v22" fill={f.color} stroke="rgba(0,0,0,0.25)" strokeWidth="1" transform={\`scale(\${f.size})\`} />
            </g>
          ))}
        </g>
      ) : null}
    </svg>
  );
}

function LarkMark() {
  return (
    <svg width="34" height="30" viewBox="-50 -72 106 76" aria-hidden {...stylex.props(styles.block)}>
      <Lark color="var(--lark)" dark="var(--lark-dark)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

const prefersLess = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function MobileSuccessCelebrationTemplate() {
  const [phase, setPhase] = useState<Phase>('ready');
  const [isHolding, setHolding] = useState(false);
  const [wasShort, setShort] = useState(false);
  const [sent, setSent] = useState(0);
  const [isFinished, setFinished] = useState(false);
  const [feathers, setFeathers] = useState(false);
  const [balance, setBalance] = useState(BALANCE);
  const held = useRef<number | null>(null);
  const isLanded = phase === 'landed';

  const release = () => {
    if (held.current === null) return;
    window.clearTimeout(held.current);
    held.current = null;
    setHolding(false);
    setShort(true);
  };
  const send = () => {
    if (held.current !== null) window.clearTimeout(held.current);
    held.current = null;
    setHolding(false);
    setShort(false);
    if (prefersLess()) {
      setSent(AMOUNT);
      setPhase('landed');
    } else {
      setSent(0);
      setPhase('flying');
    }
  };
  useEffect(() => {
    if (phase !== 'flying') return undefined;
    const timer = window.setTimeout(() => {
      setPhase('landed');
      setFeathers(true);
    }, FLY_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (!feathers) return undefined;
    const timer = window.setTimeout(() => setFeathers(false), 2900);
    return () => window.clearTimeout(timer);
  }, [feathers]);
  // The balance runs down in 24 eased steps once the bird lands.
  useEffect(() => {
    if (!isLanded || sent >= AMOUNT) return undefined;
    const timer = window.setTimeout(() => setSent(Math.min(AMOUNT, sent + Math.max(100, Math.ceil((AMOUNT - sent) * 0.2)))), 45);
    return () => window.clearTimeout(timer);
  }, [isLanded, sent]);

  const reset = (keeps: boolean) => {
    if (keeps) setBalance(balance - AMOUNT);
    setPhase('ready');
    setSent(0);
    setFinished(false);
    setFeathers(false);
  };
  const canSend = balance >= AMOUNT;

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.header)}>
          <span {...stylex.props(styles.brand)}>
            <LarkMark />
            <Heading level={1}>Larkpay</Heading>
          </span>
        </header>
        <div {...stylex.props(styles.scroll)}>
          <section {...stylex.props(styles.scene, isLanded && styles.sceneAfter)}>
            <Scene phase={phase} isHolding={isHolding} showsFeathers={feathers} />
            <div {...stylex.props(styles.headline)} aria-live="polite">
              <p {...stylex.props(styles.status)}>{phase === 'ready' ? 'Send Maya' : phase === 'flying' ? 'On its way' : 'Maya has it'}</p>
              <p {...stylex.props(styles.amount)}>{money(AMOUNT)}</p>
            </div>
          </section>

          <section aria-label={isLanded ? 'Receipt' : 'Details'} {...stylex.props(styles.rows)}>
            <div {...stylex.props(styles.row)}>
              <span {...stylex.props(styles.sub)}>To</span>
              <span {...stylex.props(styles.value)}>Maya Trent, Beacon 4821</span>
            </div>
            <div {...stylex.props(styles.row)}>
              <span {...stylex.props(styles.sub)}>For</span>
              <span {...stylex.props(styles.value)}>Cabin weekend</span>
            </div>
            <div {...stylex.props(styles.row)}>
              <span {...stylex.props(styles.sub)}>{isLanded ? 'Your balance now' : 'Your balance'}</span>
              <span {...stylex.props(styles.value, isLanded && styles.valueBig)}>{money(balance - sent)}</span>
            </div>
            {isLanded ? (
              <div {...stylex.props(styles.row)}>
                <span {...stylex.props(styles.sub)}>Sent</span>
                <span {...stylex.props(styles.value)}>Friday, July 10, 9:41 AM</span>
              </div>
            ) : (
              <div {...stylex.props(styles.row)}>
                <span {...stylex.props(styles.sub)}>Fee</span>
                <span {...stylex.props(styles.value)}>None</span>
              </div>
            )}
          </section>
        </div>

        <footer {...stylex.props(styles.dock)}>
          {isLanded ? (
            <>
              <div {...stylex.props(styles.pair)}>
                <Button label="Send again" variant="secondary" isDisabled={balance - AMOUNT < AMOUNT} style={{height: 60, fontSize: 17}} onClick={() => reset(true)} />
                <Button label={isFinished ? 'Saved' : 'Save receipt'} variant="primary" isDisabled={isFinished} style={{height: 60, fontSize: 17}} onClick={() => setFinished(true)} />
              </div>
              <button type="button" {...stylex.props(styles.press, styles.link)} onClick={() => reset(false)}>
                Take it back
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={phase === 'flying' || !canSend}
                {...stylex.props(styles.press, styles.hold)}
                onPointerDown={() => {
                  setHolding(true);
                  held.current = window.setTimeout(send, HOLD_MS);
                }}
                onPointerUp={release}
                onPointerLeave={release}
                onPointerCancel={release}
                onContextMenu={event => event.preventDefault()}
                onClick={event => {
                  if (event.detail === 0) send();
                }}>
                <span {...stylex.props(styles.holdFill, isHolding && styles.holdOn)} />
                <span {...stylex.props(styles.holdText)}>{phase === 'flying' ? 'Sending' : \`Hold to send \${money(AMOUNT)}\`}</span>
              </button>
              {phase === 'flying' ? (
                <span {...stylex.props(styles.link, styles.linkNote)}>No need to hold any more</span>
              ) : (
                <button type="button" {...stylex.props(styles.press, styles.link)} onClick={send}>
                  {wasShort ? 'Hold a little longer, or tap here' : 'Send without holding'}
                </button>
              )}
            </>
          )}
        </footer>
      </main>
    </div>
  );
}
`;export{e as default};