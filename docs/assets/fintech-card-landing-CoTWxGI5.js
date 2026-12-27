var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Fintech Card Landing — the home page for Keel, a metal company card with
 * spending rules that hold on their own.
 *
 * Frame: LayoutHeader (mark, links, order) | LayoutContent, one scrolling
 * page: the card and its options, live spending rules, receipt matching, cash
 * back, small print, footer.
 *
 * The hero is the object. The card has a real edge, brushed metal, and the
 * waterlines of a ship's hull engraved across it. It turns with the pointer
 * and catches the light. Choose the metal, type the name, turn it over, then
 * order exactly that card.
 *
 * Responsive contract:
 * - >=1040px: words and options left, card right at up to 700px wide.
 * - 641-1039px: headline, card, options in one column.
 * - <=640px: the card fills the width and holds a gentler angle, charge rows
 *   drop the person, links move to a menu.
 *
 * Container policy: the card, the paper receipt, and the order dialog are the
 * only objects. Rules and charges are rows.
 *
 * Fixture policy: fixed charges and a made-up partner bank. The grain in the
 * metal is seeded noise. No clocks or randomness.
 */

import {useMemo, useRef, useState, type CSSProperties, type PointerEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon, RotateCwIcon} from 'lucide-react';

// ============= FIXTURES =============

type FinishId = 'steel' | 'brass' | 'ink' | 'oxide';
interface Finish {
  id: FinishId;
  name: string;
  note: string;
  base: string;
  light: string;
  shade: string;
  edge: string;
  /** Colour of the engraving. */
  cut: string;
  /** The bright lip on the far side of each cut. */
  lip: string;
}
const FINISHES: Finish[] = [
  {id: 'steel', name: 'Steel', note: 'Brushed, left bare', base: '#BFC6C8', light: '#F4F7F7', shade: '#8B9497', edge: '#6F787B', cut: '#22292C', lip: 'rgba(255,255,255,0.75)'},
  {id: 'brass', name: 'Brass', note: 'Darkens where you hold it', base: '#C99F4E', light: '#F6E2AC', shade: '#8E6923', edge: '#6E4E14', cut: '#35250A', lip: 'rgba(255,244,212,0.7)'},
  {id: 'ink', name: 'Ink', note: 'Steel, dyed black', base: '#262C2F', light: '#667277', shade: '#0F1315', edge: '#050708', cut: '#DDE5E6', lip: 'rgba(0,0,0,0.6)'},
  {id: 'oxide', name: 'Oxide', note: 'The red under a ship', base: '#9E3727', light: '#E0866F', shade: '#64190F', edge: '#43100A', cut: '#FFEAE3', lip: 'rgba(60,8,2,0.55)'},
];

type Kind = 'travel' | 'meals' | 'software' | 'cash';
const KINDS: {id: Kind; name: string}[] = [
  {id: 'travel', name: 'Travel'},
  {id: 'meals', name: 'Meals'},
  {id: 'software', name: 'Software'},
  {id: 'cash', name: 'Cash machines'},
];
interface Charge {
  id: string;
  shop: string;
  who: string;
  kind: Kind;
  amount: number;
}
const CHARGES: Charge[] = [
  {id: 'c1', shop: 'Harbor Air', who: 'Nadia', kind: 'travel', amount: 412},
  {id: 'c2', shop: 'Slab Coffee', who: 'Owen', kind: 'meals', amount: 18.4},
  {id: 'c3', shop: 'Layerbase', who: 'Priya', kind: 'software', amount: 96},
  {id: 'c4', shop: 'Corner cash machine', who: 'Owen', kind: 'cash', amount: 200},
  {id: 'c5', shop: 'Hotel Lund', who: 'Nadia', kind: 'travel', amount: 688},
  {id: 'c6', shop: 'Render Farm Co', who: 'Priya', kind: 'software', amount: 1240},
  {id: 'c7', shop: 'Bodega Nine', who: 'Sam', kind: 'meals', amount: 61.5},
];

const RECEIPT = [
  {id: 'r1', text: 'Room, 2 nights', amount: 540, book: 'Travel, lodging', code: '6120'},
  {id: 'r2', text: 'City tax', amount: 48, book: 'Travel, tax', code: '6125'},
  {id: 'r3', text: 'Breakfast, 2', amount: 36, book: 'Meals, half deductible', code: '6410'},
  {id: 'r4', text: 'Parking', amount: 64, book: 'Travel, parking', code: '6130'},
];

const BACK = 0.015;
const usd = (value: number, cents = 0) => \`$\${value.toLocaleString('en-US', {minimumFractionDigits: cents, maximumFractionDigits: cents})}\`;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#0E4F49, #86D6C9)',
  '--color-text-accent': 'light-dark(#0E4F49, #8FDCCF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06211E)',
  '--color-accent-muted': 'light-dark(rgba(14, 79, 73, 0.1), rgba(134, 214, 201, 0.14))',
  '--color-background-body': 'light-dark(#E3EBE9, #0A1110)',
  '--color-background-surface': 'light-dark(#F5F8F7, #111A19)',
  '--color-background-card': 'light-dark(#FFFFFF, #16211F)',
  '--color-text-primary': 'light-dark(#10201E, #E6EFED)',
  '--color-text-secondary': 'light-dark(#48605C, #9DB2AE)',
  '--color-border': 'light-dark(rgba(16, 32, 30, 0.14), rgba(230, 239, 237, 0.14))',
  '--kl-sea': 'light-dark(#0E4F49, #0C3733)',
  '--kl-stop': 'light-dark(#A63523, #FF9C87)',
  '--kl-paper': '#FBFBF7',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  top: {backgroundColor: 'var(--color-background-body)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 650, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '440px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"words card" "picks card"', [STACK]: '"words" "card" "picks"'},
    gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'},
    columnGap: 56,
    rowGap: {default: 36, [PHONE]: 24},
    paddingBlockStart: {default: 52, [PHONE]: 18},
    overflow: 'visible',
  },
  words: {gridArea: 'words'},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 74, [STACK]: 68, [PHONE]: 46}, lineHeight: {default: '72px', [STACK]: '66px', [PHONE]: '46px'}, fontWeight: 560, letterSpacing: '-0.055em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 18, color: 'var(--color-text-secondary)', fontSize: {default: 18, [PHONE]: 17}, lineHeight: '27px', maxWidth: 430, textWrap: 'pretty'},
  picks: {gridArea: 'picks', display: 'grid', gap: 20, alignContent: 'start', maxWidth: {default: 'none', [STACK]: 480}},
  finishes: {display: 'flex', alignItems: 'center', gap: 12},
  swatch: {width: 44, height: 44, flexShrink: 0, borderRadius: '50%', borderWidth: 0, padding: 0, cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineOffset: 3, outlineColor: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.18)'},
  swatchOn: {outlineWidth: 2, outlineColor: 'var(--color-text-primary)'},
  finishName: {marginInlineStart: 4, lineHeight: '20px'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 14, lineHeight: '20px'},
  num: {fontVariantNumeric: 'tabular-nums'},
  actions: {display: 'flex', gap: 8, flexWrap: 'wrap'},
  cta: {height: 46, paddingInline: 22, fontSize: 16},

  // ---- card ----
  stage: {gridArea: 'card', display: 'grid', placeItems: 'center', perspective: 1700, minHeight: {default: 600, [STACK]: 480, [PHONE]: 256}, touchAction: 'pan-y'},
  card: {
    position: 'relative',
    width: '100%',
    maxWidth: 690,
    aspectRatio: '1.586',
    containerType: 'inline-size',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    transformStyle: 'preserve-3d',
    transitionProperty: 'transform',
    transitionDuration: {default: '700ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    outlineWidth: 0,
  },
  live: {transitionDuration: '140ms'},
  ring: {boxShadow: {default: 'none', ':is(button:focus-visible > *)': '0 0 0 3px var(--color-accent)'}},
  layer: {position: 'absolute', inset: 0, borderRadius: '4.6cqw'},
  face: {position: 'absolute', inset: 0, borderRadius: '4.6cqw', overflow: 'hidden', backfaceVisibility: 'hidden', transitionProperty: 'background-color', transitionDuration: '300ms'},
  shadow: {position: 'absolute', insetInline: '4%', insetBlockStart: '14%', insetBlockEnd: '-12%', borderRadius: 60, backgroundColor: 'rgba(6, 26, 24, 0.42)', filter: 'blur(38px)'},
  grain: {position: 'absolute', inset: 0, width: '100%', height: '100%', mixBlendMode: 'overlay', opacity: 0.75},
  hull: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  shine: {position: 'absolute', inset: '-30%', backgroundImage: 'linear-gradient(112deg, transparent 38%, rgba(255,255,255,0.5) 49%, rgba(255,255,255,0.08) 56%, transparent 64%)', mixBlendMode: 'soft-light', transform: 'translateX(var(--shine, 0%))'},
  lip: {position: 'absolute', inset: 0, borderRadius: '4.6cqw', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), inset 1px 0 0 rgba(255,255,255,0.25), inset 0 -1px 0 rgba(0,0,0,0.3)'},
  stripe: {position: 'absolute', insetInline: 0, insetBlockStart: '11%', height: '19%', backgroundColor: '#0B0E0F'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '39px'}, fontWeight: 560, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 700},
  sub: {margin: 0, marginBlockStart: 14, color: 'var(--color-text-secondary)', fontSize: 17, lineHeight: '26px', maxWidth: 500, textWrap: 'pretty'},

  // ---- rules ----
  rules: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 44, marginBlockStart: 40, alignItems: 'start'},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12},
  switches: {marginBlockStart: 14},
  switchRow: {paddingBlock: 13, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  tally: {display: 'flex', gap: {default: 48, [PHONE]: 28}, marginBlockEnd: 18},
  tallyBig: {fontSize: {default: 44, [PHONE]: 34}, lineHeight: 1.1, fontWeight: 560, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  stop: {color: 'var(--kl-stop)'},
  charge: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 72px 200px 88px', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 16, alignItems: 'center', alignContent: 'center', minHeight: {default: 54, [PHONE]: 68}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  who: {display: {default: 'block', [PHONE]: 'none'}, color: 'var(--color-text-secondary)'},
  verdict: {gridColumn: {default: 'auto', [PHONE]: '1'}, gridRow: {default: 'auto', [PHONE]: '2'}, fontSize: 15, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  amount: {textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  refused: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', fontWeight: 450},

  // ---- receipts ----
  books: {position: 'relative', marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 104, [PHONE]: 64}, backgroundColor: 'var(--kl-sea)', color: '#FFFFFF', colorScheme: 'dark'},
  booksIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 330px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 40, alignItems: 'center'},
  onSea: {color: 'rgba(255,255,255,0.82)'},
  ledger: {marginBlockStart: 32},
  entry: {
    display: 'grid',
    gridTemplateColumns: '58px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    width: '100%',
    minHeight: 54,
    paddingInline: 12,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255,255,255,0.07)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
  },
  entryOn: {backgroundColor: {default: '#F6E2AC', ':hover': '#F6E2AC'}, color: '#1D2A20', borderColor: 'transparent'},
  receipt: {justifySelf: 'center', width: '100%', maxWidth: 330, paddingInline: 26, paddingBlock: 36, backgroundColor: 'var(--kl-paper)', color: '#24302D', fontFamily: 'var(--font-family-code)', fontSize: 14, lineHeight: '20px', transform: {default: 'rotate(2.2deg)', [PHONE]: 'rotate(1.2deg)'}, maskImage: 'conic-gradient(from -45deg at bottom, transparent, #000 1deg 89deg, transparent 90deg), conic-gradient(from 135deg at top, transparent, #000 1deg 89deg, transparent 90deg)', maskSize: '16px 51%', maskPosition: 'bottom, top', maskRepeat: 'repeat-x'},
  receiptHead: {textAlign: 'center', marginBlockEnd: 18},
  receiptName: {fontSize: 18, fontWeight: 700},
  item: {display: 'flex', justifyContent: 'space-between', gap: 12, marginInline: -8, paddingInline: 8, paddingBlock: 5},
  itemOn: {backgroundColor: '#F6E2AC'},
  itemTotal: {marginBlockStart: 10, paddingBlockStart: 12, borderBlockStartWidth: 1, borderBlockStartStyle: 'dashed', borderBlockStartColor: '#24302D', fontWeight: 700},

  // ---- cash back ----
  back: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 420px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 28, alignItems: 'end'},
  backBig: {fontSize: {default: 176, [STACK]: 128, [PHONE]: 82}, lineHeight: 0.95, fontWeight: 520, letterSpacing: '-0.07em', fontVariantNumeric: 'tabular-nums', marginBlockStart: 22},

  // ---- footer ----
  footer: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 128, [PHONE]: 84}, paddingBlock: {default: 72, [PHONE]: 52}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  footHull: {position: 'absolute', insetInlineEnd: 0, insetBlock: 0, width: {default: '62%', [PHONE]: '100%'}, height: '100%', opacity: {default: 0.5, [PHONE]: 0.25}},
  footLinks: {position: 'relative', display: 'flex', flexWrap: 'wrap', columnGap: 22, marginBlockEnd: 24},
  footLink: {color: 'inherit', paddingBlock: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
  legal: {position: 'relative', margin: 0, color: 'var(--color-text-secondary)', fontSize: 14, lineHeight: '21px', maxWidth: 560, textWrap: 'pretty'},

  // ---- order ----
  orderHead: {paddingInline: 20, paddingBlockStart: 18},
  order: {display: 'grid', gap: 16, paddingInline: 20, paddingBlockStart: 14, paddingBlockEnd: 20},
  orderCard: {display: 'flex', alignItems: 'center', gap: 14},
  orderFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= HULL ENGRAVING =============

/** Half the width of the hull at one waterline. t runs from stern to bow. */
function beam(t: number, level: number): number {
  const mid = 0.4;
  const reach = 0.6 + 0.4 * level;
  const away = t < mid ? (mid - t) / (mid * reach) : (t - mid) / ((1 - mid) * reach);
  if (away >= 1) return 0;
  const shape = t < mid ? 1 - away ** 2.8 : 1 - away ** (1.7 + level * 0.5);
  return shape * level ** 0.75;
}

function hullLines(x: number, y: number, w: number, h: number, count: number): string[] {
  return Array.from({length: count}, (_, i) => {
    const level = (i + 1) / count;
    const upper: string[] = [];
    const lower: string[] = [];
    for (let k = 0; k <= 90; k++) {
      const t = k / 90;
      const b = beam(t, level) * h * 0.5;
      if (beam((k + 1) / 90, level) <= 0 && t < 0.4) continue;
      const px = (x + t * w).toFixed(1);
      upper.push(\`\${px} \${(y - b).toFixed(1)}\`);
      lower.unshift(\`\${px} \${(y + b).toFixed(1)}\`);
      if (b <= 0 && t > 0.4) break;
    }
    return \`M\${upper.join('L')}L\${lower.join('L')}Z\`;
  });
}

function Engraving({cut, lip, isBold = false}: {cut: string; lip: string; isBold?: boolean}) {
  const lines = useMemo(() => hullLines(222, 272, 880, 470, 11), []);
  const stations = Array.from({length: 11}, (_, i) => {
    const t = 0.04 + i * 0.088;
    return {x: 222 + t * 880, b: beam(t, 1) * 235};
  });
  const draw = (stroke: string, shift: number, opacity: number) => (
    <g fill="none" stroke={stroke} strokeWidth={isBold ? 1.6 : 1.15} opacity={opacity} transform={\`translate(\${shift} \${shift})\`}>
      {lines.map((d, i) => (
        <path key={i} d={d} />
      ))}
      {stations.map(({x, b}) => (
        <line key={x} x1={x} x2={x} y1={272 - b} y2={272 + b} />
      ))}
      <line x1={222} x2={1130} y1={272} y2={272} />
    </g>
  );
  return (
    <>
      {draw(lip, 1, 0.8)}
      {draw(cut, 0, 0.62)}
    </>
  );
}

function metal(finish: Finish): string {
  return \`linear-gradient(118deg, \${finish.shade} 0%, \${finish.base} 20%, \${finish.light} 38%, \${finish.base} 55%, \${finish.shade} 82%, \${finish.base} 100%)\`;
}

function KeelMark() {
  return (
    <svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M1.5 3h23c-1.5 8-5.5 12.5-11.5 12.5S3 11 1.5 3Z" />
      <path d="M13 3v18" />
    </svg>
  );
}

interface CardProps {
  finish: Finish;
  name: string;
  isBack: boolean;
  onFlip: () => void;
}

function MetalCard({finish, name, isBack, onFlip}: CardProps) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const ref = useRef<HTMLButtonElement>(null);
  const [isLive, setLive] = useState(false);
  const rest = isPhone ? {x: 9, y: -11, z: 2} : {x: 15, y: -20, z: 5};

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const box = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width - 0.5;
    const py = (event.clientY - box.top) / box.height - 0.5;
    setLive(true);
    ref.current?.style.setProperty('--tilt-x', \`\${-py * 26}deg\`);
    ref.current?.style.setProperty('--tilt-y', \`\${px * 34}deg\`);
    ref.current?.style.setProperty('--shine', \`\${px * 70}%\`);
  };
  const leave = () => {
    setLive(false);
    for (const key of ['--tilt-x', '--tilt-y', '--shine']) ref.current?.style.removeProperty(key);
  };
  const turn = isBack ? 180 : 0;
  const pose = {
    transform: \`rotateX(var(--tilt-x, \${isBack ? 6 : rest.x}deg)) rotateY(calc(var(--tilt-y, \${isBack ? 12 : rest.y}deg) + \${turn}deg)) rotateZ(\${isBack ? -1 : rest.z}deg)\`,
  };
  const cut = {fill: finish.cut};
  return (
    <div onPointerMove={move} onPointerLeave={leave} {...stylex.props(s.stage)}>
      <button ref={ref} type="button" aria-label={isBack ? 'Card back. Turn to the front' : \`\${finish.name} card for \${name || 'no name yet'}. Turn it over\`} onClick={onFlip} style={pose} {...stylex.props(s.card, isLive && s.live)}>
        <span style={{transform: \`translateZ(\${isBack ? 90 : -90}px)\`}} {...stylex.props(s.shadow)} />
        {[-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map(z => (
          <span key={z} style={{transform: \`translateZ(\${z}px)\`, backgroundColor: finish.edge}} {...stylex.props(s.layer)} />
        ))}
        <span style={{transform: 'translateZ(3.5px)', backgroundImage: metal(finish)}} {...stylex.props(s.face, s.ring)}>
          <svg aria-hidden {...stylex.props(s.grain)}>
            <filter id="kl-grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.003 0.85" numOctaves="2" seed="7" />
              <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  1.6 0 0 0 -0.45" />
              <feComposite operator="over" in2="SourceGraphic" />
            </filter>
            <rect width="100%" height="100%" fill="transparent" filter="url(#kl-grain)" />
          </svg>
          <svg viewBox="0 0 860 542" aria-hidden {...stylex.props(s.hull)}>
            <Engraving cut={finish.cut} lip={finish.lip} />
            <g transform="translate(56 58) scale(1.7)" fill="none" stroke={finish.cut} strokeWidth="2.2" strokeLinejoin="round">
              <path d="M1.5 3h23c-1.5 8-5.5 12.5-11.5 12.5S3 11 1.5 3Z" />
              <path d="M13 3v18" />
            </g>
            <text x="112" y="90" fontSize="38" fontWeight="650" letterSpacing="-0.035em" style={cut}>
              Keel
            </text>
            <g transform="translate(58 206)">
              <rect width="92" height="70" rx="12" fill="#E3C988" stroke="#6E5420" strokeWidth="1.5" />
              <path d="M0 24h28v22H0M92 24H64v22h28M28 0v70M64 0v70M28 35h36" fill="none" stroke="#6E5420" strokeWidth="1.5" />
            </g>
            <g transform="translate(176 241)" fill="none" stroke={finish.cut} strokeWidth="4" strokeLinecap="round">
              <path d="M0 -10a16 16 0 0 1 0 20M11 -18a29 29 0 0 1 0 36M22 -26a42 42 0 0 1 0 52" />
            </g>
            <text x="58" y="478" fontSize="31" fontWeight="600" letterSpacing="0.01em" style={cut}>
              {name || 'Your name'}
            </text>
          </svg>
          <span {...stylex.props(s.shine)} />
          <span {...stylex.props(s.lip)} />
        </span>
        <span style={{transform: 'rotateY(180deg) translateZ(3.5px)', backgroundImage: metal(finish)}} {...stylex.props(s.face, s.ring)}>
          <span {...stylex.props(s.stripe)} />
          <svg viewBox="0 0 860 542" aria-hidden {...stylex.props(s.hull)}>
            <text x="58" y="300" fontSize="44" fontWeight="550" letterSpacing="0.04em" style={cut}>
              5412 0088 4471 3742
            </text>
            <text x="58" y="352" fontSize="26" style={cut}>
              Good until 11/31
            </text>
            <text x="330" y="352" fontSize="26" style={cut}>
              Code 208
            </text>
            <text x="58" y="470" fontSize="22" style={cut} opacity="0.85">
              Found this card? Post it in any mailbox.
            </text>
            <text x="58" y="500" fontSize="22" style={cut} opacity="0.85">
              Keel, 14 Slipway Road, Portland, ME 04101
            </text>
          </svg>
          <span {...stylex.props(s.shine)} />
          <span {...stylex.props(s.lip)} />
        </span>
      </button>
    </div>
  );
}

// ============= SECTIONS =============

function Rules() {
  const [limit, setLimit] = useState(700);
  const [allowed, setAllowed] = useState<Record<Kind, boolean>>({travel: true, meals: true, software: true, cash: false});
  const [isFrozen, setFrozen] = useState(false);
  const judged = CHARGES.map(charge => {
    let reason = '';
    if (isFrozen) reason = 'Refused, card is frozen';
    else if (!allowed[charge.kind]) reason = \`Refused, no \${KINDS.find(kind => kind.id === charge.kind)?.name.toLowerCase()}\`;
    else if (charge.amount > limit) reason = 'Refused, over the limit';
    return {...charge, reason};
  });
  const spent = judged.filter(charge => !charge.reason).reduce((sum, charge) => sum + charge.amount, 0);
  const refused = judged.filter(charge => charge.reason).length;
  return (
    <div {...stylex.props(s.rules)}>
      <div>
        <div {...stylex.props(s.dialHead)}>
          <span>Most for one purchase</span>
          <span {...stylex.props(s.strong, s.num)}>{usd(limit)}</span>
        </div>
        <Slider label="Most for one purchase" isLabelHidden valueDisplay="none" min={50} max={1500} step={50} value={limit} onChange={setLimit} formatValue={value => usd(value)} />
        <div {...stylex.props(s.switches)}>
          {KINDS.map(kind => (
            <div key={kind.id} {...stylex.props(s.switchRow)}>
              <Switch label={kind.name} labelPosition="start" labelSpacing="spread" width="100%" value={allowed[kind.id]} onChange={value => setAllowed(now => ({...now, [kind.id]: value}))} />
            </div>
          ))}
          <div {...stylex.props(s.switchRow)}>
            <Switch label="Freeze every card" labelPosition="start" labelSpacing="spread" width="100%" value={isFrozen} onChange={setFrozen} />
          </div>
        </div>
      </div>
      <div>
        <div aria-live="polite" {...stylex.props(s.tally)}>
          <div>
            <div {...stylex.props(s.tallyBig)}>{usd(spent, 2)}</div>
            <div {...stylex.props(s.quiet)}>went through</div>
          </div>
          <div>
            <div {...stylex.props(s.tallyBig, refused > 0 && s.stop)}>{refused}</div>
            <div {...stylex.props(s.quiet)}>refused at the till</div>
          </div>
        </div>
        {judged.map(charge => {
          const isRefused = charge.reason !== '';
          return (
            <div key={charge.id} {...stylex.props(s.charge)}>
              <span {...stylex.props(s.strong)}>{charge.shop}</span>
              <span {...stylex.props(s.who)}>{charge.who}</span>
              <span {...stylex.props(s.verdict, isRefused && s.stop)}>{charge.reason || KINDS.find(kind => kind.id === charge.kind)?.name}</span>
              <span {...stylex.props(s.amount, isRefused && s.refused)}>{usd(charge.amount, 2)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Books() {
  const [picked, setPicked] = useState('r3');
  const total = RECEIPT.reduce((sum, item) => sum + item.amount, 0);
  return (
    <div {...stylex.props(s.wrap, s.booksIn)}>
      <div>
        <h2 {...stylex.props(s.h2)}>It reads the receipt, line by line</h2>
        <p {...stylex.props(s.sub, s.onSea)}>Nadia took one photo at the front desk. Keel split it into the right accounts before she reached the lift. Press a line to see where it came from.</p>
        <div {...stylex.props(s.ledger)}>
          {RECEIPT.map(item => {
            const isOn = item.id === picked;
            return (
              <button key={item.id} type="button" aria-pressed={isOn} onClick={() => setPicked(item.id)} {...stylex.props(s.entry, isOn && s.entryOn)}>
                <span {...stylex.props(s.num)}>{item.code}</span>
                <span {...stylex.props(s.strong)}>{item.book}</span>
                <span {...stylex.props(s.num)}>{usd(item.amount, 2)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div {...stylex.props(s.receipt)}>
        <div {...stylex.props(s.receiptHead)}>
          <div {...stylex.props(s.receiptName)}>Hotel Lund</div>
          <div>Strandgatan 4, Malmö</div>
        </div>
        {RECEIPT.map(item => (
          <div key={item.id} {...stylex.props(s.item, item.id === picked && s.itemOn)}>
            <span>{item.text}</span>
            <span {...stylex.props(s.num)}>{item.amount.toFixed(2)}</span>
          </div>
        ))}
        <div {...stylex.props(s.item, s.itemTotal)}>
          <span>Total</span>
          <span {...stylex.props(s.num)}>{total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

function CashBack() {
  const [spend, setSpend] = useState(40_000);
  return (
    <div {...stylex.props(s.back)}>
      <div>
        <h2 {...stylex.props(s.h2)}>It pays you to use it</h2>
        <div aria-live="polite" {...stylex.props(s.backBig)}>
          {usd(spend * 12 * BACK)}
        </div>
        <p {...stylex.props(s.sub)}>back each year, at 1.5% of everything. No yearly fee, no fee abroad, and no points to work out.</p>
      </div>
      <div>
        <div {...stylex.props(s.dialHead)}>
          <span>Your team spends each month</span>
          <span {...stylex.props(s.strong, s.num)}>{usd(spend)}</span>
        </div>
        <Slider label="Your team spends each month" isLabelHidden valueDisplay="none" min={2_000} max={200_000} step={2_000} value={spend} onChange={setSpend} formatValue={value => usd(value)} />
      </div>
    </div>
  );
}

function Order({finish, name, onClose}: {finish: Finish; name: string; onClose: () => void}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isDone, setDone] = useState(false);
  const submit = () => {
    if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setDone(true);
    else setError(email.trim() === '' ? 'Enter your work email' : 'That address is missing something');
  };
  return (
    <>
      <div {...stylex.props(s.orderHead)}>
        <DialogHeader title={isDone ? 'We are making your card' : 'Order this card'} onOpenChange={onClose} />
      </div>
      <div {...stylex.props(s.order)}>
        <div {...stylex.props(s.orderCard)}>
          <span style={{backgroundImage: metal(finish)}} {...stylex.props(s.swatch)} />
          <div>
            <div {...stylex.props(s.strong)}>{name || 'No name yet'}</div>
            <div {...stylex.props(s.quiet)}>
              {finish.name}. {finish.note}.
            </div>
          </div>
        </div>
        {isDone ? (
          <p role="status" {...stylex.props(s.sub)}>
            We wrote to {email.trim()} with what we need to open your account. Cards ship two days after that.
          </p>
        ) : (
          <TextInput
            type="email"
            label="Work email"
            value={email}
            onChange={value => {
              setEmail(value);
              setError('');
            }}
            onEnter={submit}
            status={error ? {type: 'error', message: error} : undefined}
            width="100%"
          />
        )}
        <div {...stylex.props(s.orderFoot)}>{isDone ? <Button size="lg" variant="primary" label="Done" onClick={onClose} /> : <Button size="lg" variant="primary" label="Order" onClick={submit} />}</div>
      </div>
    </>
  );
}

// ============= PAGE =============

export default function FintechCardLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [finishId, setFinishId] = useState<FinishId>('steel');
  const [name, setName] = useState('Nadia Lindgren');
  const [isBack, setBack] = useState(false);
  const [isOrdering, setOrdering] = useState(false);
  const rulesRef = useRef<HTMLElement>(null);
  const booksRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLElement>(null);
  const finish = FINISHES.find(item => item.id === finishId) ?? FINISHES[0];
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Rules', onClick: () => go(rulesRef)},
    {label: 'Receipts', onClick: () => go(booksRef)},
    {label: 'Cash back', onClick: () => go(backRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <KeelMark />
                Keel
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Order a card" onClick={() => setOrdering(true)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.wrap, s.hero)}>
                <div {...stylex.props(s.words)}>
                  <h1 {...stylex.props(s.headline)}>Company money on an even keel</h1>
                  <p {...stylex.props(s.lede)}>A metal card for each person, with rules that hold. It refuses what it should, finds the receipt, and files the rest.</p>
                </div>
                <MetalCard finish={finish} name={name} isBack={isBack} onFlip={() => setBack(now => !now)} />
                <div {...stylex.props(s.picks)}>
                  <div role="radiogroup" aria-label="Metal" {...stylex.props(s.finishes)}>
                    {FINISHES.map(item => {
                      const isOn = item.id === finishId;
                      return <button key={item.id} type="button" role="radio" aria-checked={isOn} aria-label={item.name} onClick={() => setFinishId(item.id)} style={{backgroundImage: metal(item)}} {...stylex.props(s.swatch, isOn && s.swatchOn)} />;
                    })}
                    <div {...stylex.props(s.finishName)}>
                      <div {...stylex.props(s.strong)}>{finish.name}</div>
                      <div {...stylex.props(s.quiet, s.small)}>{finish.note}</div>
                    </div>
                  </div>
                  <TextInput label="Name on the card" value={name} onChange={value => setName(value.slice(0, 26))} width="100%" size="lg" />
                  <div {...stylex.props(s.actions)}>
                    <Button variant="primary" label="Order this card" onClick={() => setOrdering(true)} xstyle={s.cta} />
                    <Button label={isBack ? 'See the front' : 'See the back'} icon={<Icon icon={RotateCwIcon} size="sm" color="inherit" />} onClick={() => setBack(now => !now)} xstyle={s.cta} />
                  </div>
                </div>
              </section>

              <section ref={rulesRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Set a rule and watch it hold</h2>
                <Rules />
              </section>

              <section ref={booksRef} {...stylex.props(s.books)}>
                <Books />
              </section>

              <section ref={backRef} {...stylex.props(s.wrap, s.section)}>
                <CashBack />
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <svg viewBox="200 20 920 500" preserveAspectRatio="xMaxYMid meet" aria-hidden {...stylex.props(s.footHull)}>
                <Engraving cut="var(--color-accent)" lip="transparent" isBold />
              </svg>
              <div {...stylex.props(s.wrap)}>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Help', 'Security', 'Agreements', 'Jobs', 'Privacy'].map(link => (
                    <a key={link} href="#fintech-card-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
                <p {...stylex.props(s.legal)}>Keel is a financial technology company and not a bank. Cards are issued by Tidewater Bank, N.A. Deposits are held at Tidewater Bank and insured up to $250,000 for each depositor. Cash back is paid monthly on settled purchases.</p>
              </div>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog isOpen={isOrdering} onOpenChange={() => setOrdering(false)} width={420} purpose="form" padding={0}>
        {isOrdering && <Order finish={finish} name={name.trim()} onClose={() => setOrdering(false)} />}
      </Dialog>
    </div>
  );
}
`;export{e as default};