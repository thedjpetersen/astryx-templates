var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * CTA & Banner Showcase — five ways Polder asks you to order flower bulbs.
 * Polder posts bulbs in autumn and they come up in spring.
 *
 * Frame: LayoutHeader (mark, flower colors, preview width) | LayoutContent:
 * one large stage holding the banner at full size, then a strip of the other
 * banners drawn live at a fifth of the size.
 *
 * The banners: a field that opens as you type your email, a planter you fill
 * with a slider, a van that leaves on time, a slim bar over a page, and a gift
 * with a name on it. Flower color is one shared setting, so all five and
 * their thumbnails change together.
 *
 * Responsive contract:
 * - >=900px: stage is 600px tall; the strip shows five across.
 * - <900px: the strip scrolls sideways; the preview width control goes away
 *   because the page is already narrow.
 * - Each banner is laid out from the width of its own stage, so the Phone
 *   preview shows what a phone would show.
 *
 * Container policy: banners are full-bleed color, never cards.
 *
 * Fixture policy: fixed prices, dates, and names. The clock runs down from a
 * fixed 1 day 6:12:40. No dates are read and nothing is random.
 */

import {memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type MixId = 'mixed' | 'red' | 'sunset' | 'dusk';
interface Petal {
  outer: string;
  inner: string;
}
const RED: Petal = {outer: '#E3342F', inner: '#B81F22'};
const YELLOW: Petal = {outer: '#FFC727', inner: '#EFA50C'};
const PINK: Petal = {outer: '#FF8DB4', inner: '#F0608F'};
const WHITE: Petal = {outer: '#FFFFFF', inner: '#E6E9DE'};
const PURPLE: Petal = {outer: '#7A3FC0', inner: '#5A2799'};
const ORANGE: Petal = {outer: '#FF7A2F', inner: '#E2570F'};

const MIXES: {id: MixId; name: string; petals: Petal[]}[] = [
  {id: 'mixed', name: 'Mixed', petals: [RED, YELLOW, PINK, PURPLE, WHITE, ORANGE]},
  {id: 'red', name: 'All red', petals: [RED]},
  {id: 'sunset', name: 'Sunset', petals: [ORANGE, YELLOW, PINK]},
  {id: 'dusk', name: 'Dusk', petals: [PURPLE, WHITE, PINK]},
];

type BannerId = 'field' | 'planter' | 'van' | 'bar' | 'gift';
const BANNERS: {id: BannerId; name: string; use: string}[] = [
  {id: 'field', name: 'The field', use: 'Top of the home page. Asks for an email.'},
  {id: 'planter', name: 'The planter', use: 'Beside a product. Lets people set the amount before they buy.'},
  {id: 'van', name: 'Last van', use: 'The final days of a season. Shows how long is left.'},
  {id: 'bar', name: 'The bar', use: 'Above any page, for one piece of news. Opens for detail and can be closed.'},
  {id: 'gift', name: 'The gift', use: 'End of a page. The headline is made from the name you type.'},
];

const SHIP_DATES = [
  {place: 'Northern states', day: 'Monday, October 5'},
  {place: 'Middle states', day: 'Monday, October 19'},
  {place: 'Southern states', day: 'Monday, November 9'},
];

const VAN_SECONDS = 86400 + 6 * 3600 + 12 * 60 + 40;
const priceFor = (bulbs: number) => Math.round(bulbs * (bulbs >= 60 ? 0.6 : bulbs >= 30 ? 0.7 : 0.8));

// ============= STYLES =============

const INK = '#12301F';

const theme = {
  '--color-background-body': 'light-dark(#FFFFFF, #0D1410)',
  '--color-background-surface': 'light-dark(#FFFFFF, #0D1410)',
  '--color-accent': 'light-dark(#12301F, #FFFFFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #12301F)',
  '--color-text-primary': 'light-dark(#12301F, #EEF3EC)',
  '--color-text-secondary': 'light-dark(#56685C, #A2B2A7)',
  '--po-sky': 'light-dark(#C9E9FA, #10233B)',
  '--po-hill': 'light-dark(#9CCB8E, #1C3D2C)',
  '--po-soil': 'light-dark(#2F6B3C, #1B4A2B)',
  '--po-mill': 'light-dark(#4F6E8C, #6C8AA8)',
  '--po-desk': 'light-dark(#E8ECE6, #1A231D)',
} as CSSProperties;

/** Banners with a fixed background read the same on both schemes. */
const onLight = {colorScheme: 'light', '--color-text-primary': INK, '--color-text-secondary': '#3C5446', '--color-accent': INK, '--color-on-accent': '#FFFFFF'} as CSSProperties;
const onDark = {colorScheme: 'dark', '--color-text-primary': '#FFF3E4', '--color-text-secondary': '#D8BFD9', '--color-accent': '#FFC727', '--color-on-accent': '#2A0B2E'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 899px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const turn = stylex.keyframes({'0%': {transform: 'rotate(0deg)'}, '100%': {transform: 'rotate(360deg)'}});
const roll = stylex.keyframes({'0%': {transform: 'translateX(0)'}, '100%': {transform: 'translateX(232px)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, width: '100%', maxWidth: 1376, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 21, fontWeight: 780, letterSpacing: '-0.04em', marginInlineEnd: 'auto'},
  mixes: {display: 'flex', alignItems: 'center', gap: 4},
  mix: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    padding: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: '50%',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  mixOn: {borderColor: 'var(--color-accent)'},

  // ---- stage ----
  desk: {backgroundColor: 'var(--po-desk)'},
  stage: {position: 'relative', overflow: 'hidden', width: '100%', height: {default: 600, [STACK]: 620}, marginInline: 'auto'},
  stagePhone: {width: 390, height: 640},
  banner: {position: 'absolute', inset: 0, overflow: 'hidden', color: 'var(--color-text-primary)'},
  svg: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  inner: {position: 'relative', boxSizing: 'border-box', width: '100%', maxWidth: 1376, height: '100%', marginInline: 'auto', paddingInline: 32, paddingBlockStart: 48, pointerEvents: 'none'},
  innerNarrow: {paddingInline: 16, paddingBlockStart: 28},
  live: {pointerEvents: 'auto'},
  title: {margin: 0, color: 'inherit', fontSize: 68, lineHeight: '66px', fontWeight: 800, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 640},
  titleNarrow: {fontSize: 42, lineHeight: '42px'},
  text: {margin: 0, marginBlockStart: 16, marginBlockEnd: 20, maxWidth: 420, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '26px', textWrap: 'pretty'},
  textNarrow: {fontSize: 16, lineHeight: '23px', marginBlockStart: 10, marginBlockEnd: 14},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8, maxWidth: 420},
  grow: {flexGrow: 1, minWidth: 0},
  tall: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  said: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontWeight: 650},
  mill: {animationName: {default: turn, [REDUCED]: 'none'}, animationDuration: '16s', animationTimingFunction: 'linear', animationIterationCount: 'infinite', transformOrigin: '0 0'},
  cup: {transitionProperty: 'transform', transitionDuration: {default: '420ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.5, 0.6, 1)'},

  // ---- planter ----
  amount: {display: 'flex', alignItems: 'baseline', gap: 10, marginBlockEnd: 6},
  amountBig: {fontSize: 34, lineHeight: '38px', fontWeight: 780, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums'},

  // ---- van ----
  clock: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 24, fontWeight: 800, letterSpacing: '-0.06em', fontSize: 136, lineHeight: '120px', fontVariantNumeric: 'tabular-nums', color: '#FFC727'},
  clockNarrow: {fontSize: 80, lineHeight: '74px', gap: 0, flexDirection: 'column'},
  roll: {animationName: {default: roll, [REDUCED]: 'none'}, animationDuration: '7s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  parcelText: {fill: '#3B1240', fontFamily: 'var(--font-family-body)', fontWeight: 750, fontSize: 19, textAnchor: 'middle'},

  // ---- bar ----
  bar: {position: 'relative', zIndex: 1, backgroundColor: '#FF7A2F', color: INK},
  barRow: {display: 'flex', alignItems: 'center', gap: 12, boxSizing: 'border-box', width: '100%', maxWidth: 1376, minHeight: 56, marginInline: 'auto', paddingInline: 32, paddingBlock: 8},
  barNarrow: {paddingInline: 16, gap: 4},
  keep: {flexShrink: 0},
  barText: {flexGrow: 1, minWidth: 0, fontWeight: 650, textWrap: 'pretty'},
  dates: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 24, boxSizing: 'border-box', maxWidth: 1376, marginInline: 'auto', paddingInline: 32, paddingBlockStart: 12, paddingBlockEnd: 24, margin: 0},
  datesNarrow: {gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, paddingInline: 16},
  date: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 750, letterSpacing: '-0.025em'},
  back: {position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'center', paddingBlockStart: 12},

  // ---- gift ----
  swatches: {display: 'flex', gap: 8, marginBlockEnd: 16},
  swatch: (color: string) => ({
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: '#D5C6FF',
    borderRadius: '50%',
    backgroundColor: color,
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: INK,
  }),
  swatchOn: {boxShadow: \`0 0 0 3px \${INK}\`},
  tagText: {fill: INK, fontFamily: 'var(--font-family-heading)', fontWeight: 780, letterSpacing: '-0.03em', textAnchor: 'middle'},

  // ---- strip ----
  about: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, boxSizing: 'border-box', maxWidth: 1376, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBlockStart: 20},
  aboutName: {margin: 0, color: 'inherit', fontSize: 20, lineHeight: '26px', fontWeight: 740, letterSpacing: '-0.025em'},
  quiet: {color: 'var(--color-text-secondary)'},
  strip: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(5, 200px)'},
    gap: 14,
    boxSizing: 'border-box',
    maxWidth: 1376,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 14,
    overflowX: {default: 'visible', [STACK]: 'auto'},
    scrollbarWidth: 'none',
  },
  thumb: {position: 'relative', height: 124, overflow: 'hidden', borderRadius: 12},
  pick: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: -3,
  },
  thumbOn: {boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 5px var(--color-accent)'},
  mini: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, width: 1240, height: 600, transform: 'scale(0.2067)', transformOrigin: '0 0', pointerEvents: 'none'},
});

// ============= FLOWERS =============

/** A tulip standing on 0,0, about 100 tall. \`open\` runs from a bud to full. */
const Tulip = memo(function Tulip({petal, open, lean = 0}: {petal: Petal; open: number; lean?: number}) {
  const isBud = open <= 0;
  const spread = open * 17;
  return (
    <g transform={lean ? \`rotate(\${lean})\` : undefined}>
      <path d="M0 2Q3 -30 0 -60" fill="none" stroke="#2E8B47" strokeWidth={5} strokeLinecap="round" />
      <path d="M0 0Q-26 -14 -24 -50Q-6 -34 0 0Q4 -26 24 -40Q24 -10 0 0Z" fill="#3FA35A" />
      <g transform="translate(0 -58)">
        <g style={{transform: \`scale(\${isBud ? 0.55 : 1})\`}} {...stylex.props(s.cup)}>
          <path d="M-9 -4Q-13 -34 0 -46Q13 -34 9 -4Z" fill={isBud ? '#7DB85C' : petal.inner} />
          <g style={{transform: \`rotate(\${-spread}deg)\`}} {...stylex.props(s.cup)}>
            <path d="M0 6Q-22 2 -19 -20Q-18 -36 -11 -44Q3 -28 3 -4Z" fill={isBud ? '#5E9C45' : petal.outer} />
          </g>
          <g style={{transform: \`rotate(\${spread}deg)\`}} {...stylex.props(s.cup)}>
            <path d="M0 6Q22 2 19 -20Q18 -36 11 -44Q-3 -28 -3 -4Z" fill={isBud ? '#6BAA50' : petal.outer} />
          </g>
          {!isBud && <path d="M0 7Q-13 2 -11 -14Q-9 -26 0 -34Q9 -26 11 -14Q13 2 0 7Z" fill={petal.inner} />}
        </g>
      </g>
    </g>
  );
});

/** Rows of tulips that meet at one point on the horizon. */
function Field({w, h, petals, open, isNarrow}: {w: number; h: number; petals: Petal[]; open: number; isNarrow: boolean}) {
  const horizon = h * (isNarrow ? 0.52 : 0.5);
  const middle = w * (isNarrow ? 0.7 : 0.66);
  const rows = isNarrow ? 10 : 22;
  const span = w * (isNarrow ? 2.7 : 2.35);
  const left = w / 2 - span / 2;
  const each = span / rows;
  const ranks = isNarrow ? [0.26, 0.36, 0.48, 0.62, 0.78, 0.97] : [0.2, 0.27, 0.35, 0.44, 0.54, 0.66, 0.8, 0.97];
  const depth = h - horizon + 10;
  const xAt = (x: number, d: number) => middle + (x - middle) * d;
  return (
    <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden {...stylex.props(s.svg)}>
      <path d={\`M0 \${horizon + 4}V\${horizon - 16}Q\${w * 0.2} \${horizon - 34} \${w * 0.45} \${horizon - 14}T\${w} \${horizon - 22}V\${horizon + 4}Z\`} fill="var(--po-hill)" />
      <g transform={\`translate(\${w * (isNarrow ? 0.86 : 0.84)} \${horizon - 12}) scale(\${isNarrow ? 0.44 : 1})\`} fill="var(--po-mill)">
        <path d="M-22 0L-13 -92H13L22 0Z" />
        <path d="M-15 -90Q0 -116 15 -90Z" />
        <g transform="translate(0 -92)">
          <g {...stylex.props(s.mill)}>
            {[0, 90, 180, 270].map(a => (
              <path key={a} d="M-2 0V-74H16V-14H2V0Z" stroke="var(--po-sky)" strokeWidth={1.500} transform={\`rotate(\${a + 38})\`} />
            ))}
          </g>
        </g>
      </g>
      <rect y={horizon} width={w} height={h - horizon} fill="var(--po-soil)" />
      {Array.from({length: rows}, (_, i) => {
        const a = left + each * (i + 0.14);
        const b = left + each * (i + 0.86);
        const far = 0.03;
        const near = ranks[0] + 0.02;
        return <path key={i} d={\`M\${xAt(a, far)} \${horizon + depth * far * 0.5}H\${xAt(b, far)}L\${xAt(b, near)} \${horizon + depth * near}H\${xAt(a, near)}Z\`} fill={petals[i % petals.length].outer} />;
      })}
      {ranks.map((d, rank) =>
        Array.from({length: rows}, (_, i) =>
          [0.28, 0.72].map((side, k) => {
            const x = xAt(left + each * (i + side), d) + ((rank * 7 + i * 3) % 5) * d * 2 - 4 * d;
            const size = d * (isNarrow ? 0.96 : 1.12);
            if (x < -60 || x > w + 60) return null;
            // The far rows are already out; the near ones open as you type.
            const bloom = d < 0.5 ? 0.8 : Math.max(0, Math.min(1, open * 2.4 - (d - 0.5) * 2.4 - ((i + k) % 3) * 0.12));
            return (
              <g key={\`\${rank}-\${i}-\${k}\`} transform={\`translate(\${x.toFixed(1)} \${(horizon + depth * d + (k ? 4 * d : 0)).toFixed(1)}) scale(\${size.toFixed(3)})\`}>
                <Tulip petal={petals[i % petals.length]} open={bloom} lean={((i * 5 + rank * 3 + k) % 7) - 3} />
              </g>
            );
          }),
        ),
      )}
    </svg>
  );
}

function PolderMark() {
  return (
    <svg width="26" height="28" viewBox="-13 -28 26 28" aria-hidden>
      <path d="M0 0V-12" stroke="#2E8B47" strokeWidth="3" strokeLinecap="round" />
      <path d="M-10 -26L-4 -20L0 -27L4 -20L10 -26Q13 -9 0 -8Q-13 -9 -10 -26Z" fill="#E3342F" />
    </svg>
  );
}

// ============= BANNERS =============

interface BannerProps {
  w: number;
  h: number;
  petals: Petal[];
  isNarrow: boolean;
}

function FieldBanner({w, h, petals, isNarrow}: BannerProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  const isValid = /^\\S+@\\S+\\.\\S+$/.test(email.trim());
  const open = isSent || isValid ? 1 : Math.min(0.8, 0.3 + email.length * 0.035);
  return (
    <div style={{backgroundColor: 'var(--po-sky)'}} {...stylex.props(s.banner)}>
      <Field w={w} h={h} petals={petals} open={open} isNarrow={isNarrow} />
      <div {...stylex.props(s.inner, isNarrow && s.innerNarrow)}>
        <h2 {...stylex.props(s.title, isNarrow && s.titleNarrow)}>Order in October, forget until April</h2>
        <p {...stylex.props(s.text, isNarrow && s.textNarrow)}>We post the bulbs. You put them in the ground, and spring does the rest.</p>
        <div {...stylex.props(s.live)}>
          {isSent ? (
            <div role="status" {...stylex.props(s.said)}>
              <Icon icon={CheckIcon} size="md" color="inherit" />
              We’ll write to {email.trim()} in October
              <Button variant="ghost" label="Undo" onClick={() => setSent(false)} />
            </div>
          ) : (
            <form
              noValidate
              onSubmit={event => {
                event.preventDefault();
                if (isValid) setSent(true);
                else setError(email.trim() === '' ? 'Enter an email address' : 'That address is missing something');
              }}
              {...stylex.props(s.form)}>
              <div {...stylex.props(s.grow)}>
                <TextInput
                  type="email"
                  label="Email"
                  isLabelHidden
                  placeholder="you@example.com"
                  value={email}
                  onChange={value => {
                    setEmail(value);
                    setError('');
                  }}
                  status={error ? {type: 'error', message: error} : undefined}
                  controlStyle={{height: 44, fontSize: 16, backgroundColor: 'var(--color-background-body)'}}
                  width="100%"
                />
              </div>
              <Button type="submit" variant="primary" label="Remind me" xstyle={s.tall} />
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function PlanterBanner({w, h, petals, isNarrow}: BannerProps) {
  const [bulbs, setBulbs] = useState(40);
  const [isOrdered, setOrdered] = useState(false);
  const boxW = isNarrow ? w - 32 : Math.min(w * 0.5, 660);
  const boxX = isNarrow ? 16 : w - Math.max(32, (w - 1312) / 2) - boxW;
  const top = h - (isNarrow ? 72 : 118);
  const ranks = 3;
  const perRank = Math.ceil(bulbs / ranks);
  const size = isNarrow ? 0.92 : 1.7;
  return (
    <div style={{...onLight, backgroundColor: '#FFD65C'}} {...stylex.props(s.banner)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} role="img" aria-label={\`A planter with \${bulbs} tulips\`} {...stylex.props(s.svg)}>
        <rect y={h - 26} width={w} height={26} fill="#F2B92C" />
        {Array.from({length: bulbs}, (_, i) => {
          const rank = i % ranks;
          const slot = Math.floor(i / ranks);
          const room = boxW - 60;
          const x = boxX + 30 + (room / perRank) * (slot + 0.5 + (rank - 1) * 0.24);
          const tall = size * (1.24 - rank * 0.13 + ((i * 7) % 5) * 0.022);
          return {x, tall, rank, i};
        })
          .sort((a, b) => a.rank - b.rank)
          .map(({x, tall, i}) => (
            <g key={i} transform={\`translate(\${x.toFixed(1)} \${top + 14}) scale(\${tall.toFixed(3)})\`}>
              <Tulip petal={petals[(Math.floor(i / ranks) + (i % ranks) * 2) % petals.length]} open={0.35 + ((i * 3) % 5) * 0.1} lean={((i * 5) % 9) - 4} />
            </g>
          ))}
        <path d={\`M\${boxX - 8} \${top}H\${boxX + boxW + 8}V\${top + 20}H\${boxX + boxW - 4}L\${boxX + boxW - 20} \${h - 12}H\${boxX + 20}L\${boxX + 4} \${top + 20}H\${boxX - 8}Z\`} fill="#C5532B" />
        <path d={\`M\${boxX + 4} \${top + 20}H\${boxX + boxW - 4}L\${boxX + boxW - 6} \${top + 30}H\${boxX + 6}Z\`} fill="#93391A" />
      </svg>
      <div {...stylex.props(s.inner, isNarrow && s.innerNarrow)}>
        <h2 style={{maxWidth: 520}} {...stylex.props(s.title, isNarrow && s.titleNarrow)}>
          Fill the box by the door
        </h2>
        <p {...stylex.props(s.text, isNarrow && s.textNarrow)}>Slide until it looks right. Bulbs cost less each when you plant more.</p>
        <div style={{maxWidth: 380}} {...stylex.props(s.live)}>
          <div aria-live="polite" {...stylex.props(s.amount)}>
            <span {...stylex.props(s.amountBig)}>{bulbs} bulbs</span>
            <span>{(priceFor(bulbs) / bulbs).toLocaleString('en-US', {style: 'currency', currency: 'USD'})} each</span>
          </div>
          <Slider
            label="Bulbs"
            isLabelHidden
            valueDisplay="none"
            min={9}
            max={90}
            step={1}
            value={bulbs}
            onChange={(value: number) => {
              setBulbs(value);
              setOrdered(false);
            }}
            formatValue={value => \`\${value} bulbs\`}
          />
          <div style={{marginTop: 16}}>
            <Button size="lg" variant="primary" icon={isOrdered ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} label={isOrdered ? 'In your basket' : \`Order for $\${priceFor(bulbs)}\`} onClick={() => setOrdered(!isOrdered)} xstyle={s.tall} />
          </div>
        </div>
      </div>
    </div>
  );
}

function VanBanner({w, h, petals, isNarrow}: BannerProps) {
  const [left, setLeft] = useState(VAN_SECONDS);
  const [isOn, setOn] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const two = (value: number) => String(value).padStart(2, '0');
  const belt = h - (isNarrow ? 40 : 52);
  const k = isNarrow ? 0.74 : 0.82;
  const count = Math.ceil(w / (232 * k)) + 2;
  return (
    <div style={{...onDark, backgroundColor: '#3B1240'}} {...stylex.props(s.banner)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden {...stylex.props(s.svg)}>
        <g transform={\`translate(0 \${belt}) scale(\${k})\`}>
          <g {...stylex.props(s.roll)}>
            {Array.from({length: count}, (_, i) => {
              const x = (i - 1) * 232 + 26;
              const tall = [96, 128, 84, 112][i % 4];
              const isYours = isOn && i === Math.floor(count / 2) - 1;
              return (
                <g key={i} transform={\`translate(\${x} 0)\`}>
                  {[26, 62, 100, 138].map((fx, j) => (
                    <g key={fx} transform={\`translate(\${fx} \${-tall + 8}) scale(\${0.7 + ((i + j) % 3) * 0.12})\`}>
                      <Tulip petal={petals[(i + j) % petals.length]} open={0.4} lean={(j - 1.5) * 5} />
                    </g>
                  ))}
                  <rect y={-tall} width={164} height={tall} rx={5} fill={isYours ? '#FFC727' : '#D79B62'} />
                  <rect y={-tall} width={164} height={16} fill={isYours ? '#EFA50C' : '#BC8049'} />
                  <rect x={36} y={-tall / 2 - 8} width={92} height={32} rx={4} fill="#FFF3E4" />
                  <text x={82} y={-tall / 2 + 15} {...stylex.props(s.parcelText)}>
                    {isYours ? 'You' : ['Ohio', 'Maine', 'Utah', 'Iowa'][i % 4]}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
        <rect y={belt} width={w} height={14} fill="#FFF3E4" />
        <rect y={belt + 14} width={w} height={h} fill="#240A28" />
        {Array.from({length: Math.ceil(w / 60)}, (_, i) => (
          <circle key={i} cx={i * 60 + 30} cy={belt + 27} r={8} fill="#6B3271" />
        ))}
      </svg>
      <div {...stylex.props(s.inner, isNarrow && s.innerNarrow)}>
        <h2 style={isNarrow ? undefined : {fontSize: 44, lineHeight: '48px'}} {...stylex.props(s.title, isNarrow && s.titleNarrow)}>
          The last van leaves Friday at noon
        </h2>
        <div role="timer" aria-label="Time left" style={{marginTop: isNarrow ? 16 : 24, marginBottom: isNarrow ? 16 : 24}} {...stylex.props(s.clock, isNarrow && s.clockNarrow)}>
          <span>{Math.floor(left / 86400)} day</span>
          <span>
            {Math.floor(left / 3600) % 24}:{two(Math.floor(left / 60) % 60)}:{two(left % 60)}
          </span>
        </div>
        <div style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16}} {...stylex.props(s.live)}>
          <Button size="lg" variant="primary" label={isOn ? 'Take mine off' : 'Get a box on it'} onClick={() => setOn(!isOn)} xstyle={s.tall} />
          <span role="status">{isOn ? 'Yours is the yellow one.' : isNarrow ? '50 bulbs for $35' : '50 mixed bulbs for $35, then nothing until next year'}</span>
        </div>
      </div>
    </div>
  );
}

function BarBanner({w, h, petals, isNarrow}: BannerProps) {
  const [isShown, setShown] = useState(true);
  const [isOpen, setOpen] = useState(false);
  const floor = h - 24;
  // Short enough to stay under the words when the bar is open.
  const size = isNarrow ? 1.7 : 1.5;
  const gap = isNarrow ? 66 : 62;
  return (
    <div style={{backgroundColor: 'var(--po-desk)'}} {...stylex.props(s.banner)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden {...stylex.props(s.svg)}>
        {Array.from({length: Math.ceil(w / gap) + 1}, (_, i) => (
          <g key={i} transform={\`translate(\${i * gap + 10} \${floor}) scale(\${size * (0.86 + ((i * 5) % 4) * 0.08)})\`}>
            <Tulip petal={petals[i % petals.length]} open={0.3 + (i % 3) * 0.2} lean={((i * 5) % 7) - 3} />
          </g>
        ))}
        <rect y={floor - 4} width={w} height={40} fill="var(--po-soil)" />
      </svg>
      {isShown ? (
        <div style={onLight} {...stylex.props(s.bar)}>
          <div {...stylex.props(s.barRow, isNarrow && s.barNarrow)}>
            <span {...stylex.props(s.barText)}>{isNarrow ? 'Frost is early, so we ship sooner' : 'Frost is coming early this year, so we’re shipping two weeks sooner.'}</span>
            <Button variant="secondary" label={isOpen ? 'Hide dates' : 'See dates'} aria-expanded={isOpen} onClick={() => setOpen(!isOpen)} xstyle={s.keep} />
            <IconButton variant="ghost" label="Close" icon={<Icon icon={XIcon} size="md" color="inherit" />} onClick={() => setShown(false)} />
          </div>
          {isOpen && (
            <dl {...stylex.props(s.dates, isNarrow && s.datesNarrow)}>
              {SHIP_DATES.map(item => (
                <div key={item.place}>
                  <dt>{item.place}</dt>
                  <dd {...stylex.props(s.date)}>{item.day}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : (
        <div {...stylex.props(s.back)}>
          <Button label="Bring the bar back" onClick={() => setShown(true)} />
        </div>
      )}
      {!(isOpen && isShown && isNarrow) && (
        <div {...stylex.props(s.inner, isNarrow && s.innerNarrow)}>
          <h2 {...stylex.props(s.title, isNarrow && s.titleNarrow)}>What’s good to plant this week</h2>
          <p {...stylex.props(s.text, isNarrow && s.textNarrow)}>Tulips, crocuses, and anything else that likes a cold winter.</p>
        </div>
      )}
    </div>
  );
}

function GiftBanner({w, h, petals, isNarrow}: BannerProps) {
  const [name, setName] = useState('Nana');
  const [picked, setPicked] = useState(0);
  const [isSent, setSent] = useState(false);
  const choices = petals.length > 1 ? petals.slice(0, 5) : [RED, YELLOW, PINK, PURPLE];
  const petal = choices[Math.min(picked, choices.length - 1)];
  const who = name.trim() || 'someone';
  const size = isNarrow ? 3.1 : 6.1;
  const x = isNarrow ? w * 0.6 : w * 0.72;
  const tag = isNarrow ? 0.62 : 1;
  return (
    <div style={{...onLight, backgroundColor: '#D5C6FF'}} {...stylex.props(s.banner)}>
      <svg viewBox={\`0 0 \${w} \${h}\`} role="img" aria-label={\`A tulip with a tag for \${who}\`} {...stylex.props(s.svg)}>
        <circle cx={x} cy={h * (isNarrow ? 0.86 : 0.58)} r={isNarrow ? 190 : 330} fill="#C3AFFA" />
        <g transform={\`translate(\${x} \${h + (isNarrow ? 24 : 72)}) scale(\${size})\`}>
          <Tulip petal={petal} open={isSent ? 1 : 0.42} lean={4} />
        </g>
        <g transform={\`translate(\${x - (isNarrow ? 4 : 0)} \${h - (isNarrow ? 88 : 150)}) scale(\${tag}) rotate(-9)\`}>
          <path d="M0 0Q-40 6 -66 40" fill="none" stroke={INK} strokeWidth={4} />
          <path d="M-300 26L-88 26L-56 58L-88 90L-300 90Q-308 90 -308 82V34Q-308 26 -300 26Z" fill="#FFFFFF" transform="translate(-6 -10)" />
          <circle cx={-84} cy={48} r={7} fill="#C3AFFA" />
          <text x={-204} y={60} fontSize={Math.min(36, 300 / Math.max(6, who.length))} {...stylex.props(s.tagText)}>
            {who}
          </text>
        </g>
      </svg>
      <div {...stylex.props(s.inner, isNarrow && s.innerNarrow)}>
        <h2 aria-live="polite" style={{maxWidth: 560, overflowWrap: 'anywhere'}} {...stylex.props(s.title, isNarrow && s.titleNarrow)}>
          {isSent ? \`\${who} will know in April\` : \`Plant something for \${who}\`}
        </h2>
        <p {...stylex.props(s.text, isNarrow && s.textNarrow)}>{isSent ? 'We send a card now and the bulbs in October.' : 'Twenty bulbs in a box with a handwritten tag, for $24.'}</p>
        <div {...stylex.props(s.live)}>
          <div role="group" aria-label="Color" {...stylex.props(s.swatches)}>
            {choices.map((choice, i) => {
              const color = choice.outer;
              return <button key={color} type="button" aria-pressed={petal === choice} aria-label={\`Color \${i + 1}\`} onClick={() => setPicked(i)} {...stylex.props(s.swatch(color), petal === choice && s.swatchOn)} />;
            })}
          </div>
          <div {...stylex.props(s.form)}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                label="Who is it for?"
                isLabelHidden
                placeholder="Who is it for?"
                value={name}
                onChange={value => {
                  setName(value.slice(0, 16));
                  setSent(false);
                }}
                controlStyle={{height: 44, fontSize: 16, backgroundColor: '#FFFFFF'}}
                width="100%"
              />
            </div>
            <Button variant="primary" label={isSent ? 'Change it' : 'Send it'} isDisabled={name.trim() === ''} onClick={() => setSent(!isSent)} xstyle={s.tall} />
          </div>
        </div>
      </div>
    </div>
  );
}

const VIEWS: Record<BannerId, (props: BannerProps) => ReactNode> = {field: FieldBanner, planter: PlanterBanner, van: VanBanner, bar: BarBanner, gift: GiftBanner};

// ============= PAGE =============

export default function MarketingCtaBanners() {
  const isStacked = useMediaQuery('(max-width: 899px)');
  const [id, setId] = useState<BannerId>('field');
  const [mixId, setMixId] = useState<MixId>('mixed');
  const [device, setDevice] = useState('desktop');
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({w: 1440, h: 600});
  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    setSize({w: node.clientWidth, h: node.clientHeight});
    const watch = new ResizeObserver(([entry]) => setSize({w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height)}));
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const banner = BANNERS.find(item => item.id === id) ?? BANNERS[0];
  const petals = (MIXES.find(item => item.id === mixId) ?? MIXES[0]).petals;
  const View = VIEWS[id];
  const isPhonePreview = device === 'phone' && !isStacked;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <PolderMark />
                Polder
              </div>
              <div role="group" aria-label="Flower colors" {...stylex.props(s.mixes)}>
                {MIXES.map(mix => (
                  <button key={mix.id} type="button" title={mix.name} aria-label={mix.name} aria-pressed={mix.id === mixId} onClick={() => setMixId(mix.id)} {...stylex.props(s.mix, mix.id === mixId && s.mixOn)}>
                    <svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden>
                      {[0, 1, 2, 3, 4, 5].map(i => (
                        <path key={i} d="M0 0Q-6 -8 0 -11Q6 -8 0 0Z" fill={mix.petals[i % mix.petals.length].outer} stroke="rgba(18,48,31,0.35)" strokeWidth={0.600} transform={\`rotate(\${i * 60})\`} />
                      ))}
                    </svg>
                  </button>
                ))}
              </div>
              {!isStacked && (
                <SegmentedControl label="Preview width" value={device} onChange={setDevice}>
                  <SegmentedControlItem value="desktop" label="Desktop" />
                  <SegmentedControlItem value="phone" label="Phone" />
                </SegmentedControl>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <h1 style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)'}}>Polder banners</h1>
              <div {...stylex.props(s.desk)}>
                <div ref={stageRef} {...stylex.props(s.stage, isPhonePreview && s.stagePhone)}>
                  <View key={id} w={size.w} h={size.h} petals={petals} isNarrow={size.w < 700} />
                </div>
              </div>
              <div aria-live="polite" {...stylex.props(s.about)}>
                <h2 {...stylex.props(s.aboutName)}>{banner.name}</h2>
                <span {...stylex.props(s.quiet)}>{banner.use}</span>
              </div>
              <div role="group" aria-label="Banners" {...stylex.props(s.strip)}>
                {BANNERS.map(item => {
                  const Mini = VIEWS[item.id];
                  const isOn = item.id === id;
                  return (
                    <div key={item.id} {...stylex.props(s.thumb, isOn && s.thumbOn)}>
                      <div inert aria-hidden {...stylex.props(s.mini)}>
                        <Mini w={1240} h={600} petals={petals} isNarrow={false} />
                      </div>
                      <button type="button" aria-label={item.name} aria-pressed={isOn} onClick={() => setId(item.id)} {...stylex.props(s.pick)} />
                    </div>
                  );
                })}
              </div>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};