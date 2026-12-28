var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Hardware Product Landing — the store page for Perch, a tabletop speaker
 * that also reads the air and chirps when the room goes stale.
 *
 * Frame: LayoutHeader (mark, links, order) | LayoutContent, one scrolling
 * page: the speaker, the speaker taken apart, a room you can fill, the
 * drawing with its measurements, the order desk, questions, footer.
 *
 * The hero is a photograph. Under it is a working drawing: six real parts are
 * stacked on one axis and a slider pulls them apart or closes them up. Five
 * colors are named after birds, and each one repaints the page as well as
 * every drawing. The photograph shows Dove, the color the page opens in.
 *
 * Responsive contract:
 * - >=1000px: words left, photograph right; the drawing at 700px tall with
 *   part names on leaders.
 * - 641-999px: photograph and drawing under their words, still with names.
 * - <=640px: the drawing fills the width with larger part names, order options
 *   stack, links move to a menu.
 *
 * Container policy: no cards. The order desk is a plain column beside the
 * objects you are buying. No words sit on the photograph.
 *
 * Fixture policy: fixed parts, prices, and room math. No clocks or randomness;
 * one local photograph, and every drawing comes from the same geometry.
 */

import {useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

const HERO_PHOTO = \`\${import.meta.env.BASE_URL}images/catalog/life-hardware-speaker.webp\`;

type WayId = 'dove' | 'canary' | 'robin' | 'jay' | 'crow';
interface Way {
  id: WayId;
  name: string;
  /** Lit top, left side, right side, and the bright rounded corner. */
  top: string;
  left: string;
  right: string;
  corner: string;
  /** The wool on the front. */
  cloth: string;
  page: string;
  accent: string;
  onAccent: string;
  quiet: string;
}
const WAYS: Way[] = [
  {id: 'dove', name: 'Dove', top: '#DDDEDC', left: '#BDBFBD', right: '#8F9290', corner: '#FFFFFF', cloth: '#CFC1A6', page: 'light-dark(#E8E2D7, #161412)', accent: 'light-dark(#5B431B, #E4C481)', onAccent: 'light-dark(#FFFFFF, #241804)', quiet: 'light-dark(#5F574A, #B8AF9F)'},
  {id: 'canary', name: 'Canary', top: '#FBE53C', left: '#EBCB12', right: '#C9A704', corner: '#FFF28A', cloth: '#D9CBAE', page: 'light-dark(#E3DBF1, #16111F)', accent: 'light-dark(#43277D, #F7E04A)', onAccent: 'light-dark(#FFFFFF, #1F1A02)', quiet: 'light-dark(#5C4F72, #B3A8C4)'},
  {id: 'robin', name: 'Robin', top: '#FF7549', left: '#EB5426', right: '#B93A13', corner: '#FFA98C', cloth: '#DCCBB2', page: 'light-dark(#D3E3E6, #0D1517)', accent: 'light-dark(#174B55, #FF8E69)', onAccent: 'light-dark(#FFFFFF, #2A0D03)', quiet: 'light-dark(#486067, #9FB3B8)'},
  {id: 'jay', name: 'Jay', top: '#5C94F5', left: '#3673DF', right: '#2352AB', corner: '#A5C5FF', cloth: '#CFC8BA', page: 'light-dark(#F6DFCF, #19110C)', accent: 'light-dark(#7A3410, #8FB6FF)', onAccent: 'light-dark(#FFFFFF, #071632)', quiet: 'light-dark(#735646, #BFA999)'},
  {id: 'crow', name: 'Crow', top: '#4A4E55', left: '#33363B', right: '#1E2023', corner: '#7C818A', cloth: '#6B675E', page: 'light-dark(#ECEBC8, #15150D)', accent: 'light-dark(#33363B, #ECEBC8)', onAccent: 'light-dark(#FFFFFF, #1E2023)', quiet: 'light-dark(#5F5F47, #B0B098)'},
];

const PARTS = [
  {id: 'shell', name: 'Shell', note: 'Aluminum, cast in one'},
  {id: 'battery', name: 'Battery', note: '20 hours, then swap it'},
  {id: 'board', name: 'Sensors', note: 'Air, light, sound, warmth'},
  {id: 'drivers', name: 'Drivers', note: 'One woofer, one tweeter'},
  {id: 'line', name: 'Light line', note: 'Glows when it chirps'},
  {id: 'grille', name: 'Grille and dial', note: 'Undyed wool, solid brass'},
];

const SPECS = [
  {name: 'Sound', value: 'One woofer, one tweeter, 40 watts'},
  {name: 'Air', value: 'CO₂ from 400 to 5,000 ppm, within 40'},
  {name: 'Also reads', value: 'Light, noise, warmth, and damp'},
  {name: 'Battery', value: '20 hours away from the wall, and you can swap it'},
  {name: 'Talks to', value: 'Phones and computers, over Bluetooth or Matter'},
  {name: 'Made of', value: 'Aluminum, wool, brass, and six screws'},
];

const PACKS = {
  '1': {count: 1, price: 249, note: 'For one good shelf'},
  '2': {count: 2, price: 458, note: 'A stereo pair, or two rooms'},
  '4': {count: 4, price: 876, note: 'The whole house'},
};
type PackId = keyof typeof PACKS;

const QUESTIONS = [
  {id: 'mic', q: 'Is it listening to me?', a: 'It measures how loud the room is and nothing else. There is no microphone that can record words, and you can see the part on the drawing above.'},
  {id: 'chirp', q: 'Can I turn the chirp off?', a: 'Yes. Press the dial once and it only glows. Hold it for two seconds and it sleeps until morning.'},
  {id: 'fix', q: 'What if it breaks?', a: 'It is covered for three years. After that we sell every part on its own, and the six screws take a normal driver.'},
];

// ============= STYLES =============

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 16,
    lineHeight: '24px',
    transitionProperty: 'background-color',
    transitionDuration: {default: '360ms', [REDUCED]: '0ms'},
  },
  wrap: {maxWidth: 1248, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  top: {backgroundColor: 'var(--color-background-body)', transitionProperty: 'background-color', transitionDuration: {default: '360ms', [REDUCED]: '0ms'}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1184, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, fontWeight: 600, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '480px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"words object" "options object"', [STACK]: '"words" "object" "options"'},
    gridTemplateRows: {default: '1fr auto', [STACK]: 'auto'},
    columnGap: 32,
    paddingBlockStart: {default: 40, [PHONE]: 16},
  },
  heroPhoto: {gridArea: 'object', display: 'block', width: '100%', height: {default: 620, [STACK]: 'auto'}, aspectRatio: {default: 'auto', [STACK]: '16 / 9', [PHONE]: '5 / 4'}, objectFit: 'cover', objectPosition: '46% 50%', borderRadius: {default: 32, [PHONE]: 22}, marginBlock: {default: 0, [STACK]: 32, [PHONE]: 24}},
  heroTight: {gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'}},
  heroOptions: {gridArea: 'options', alignSelf: 'start', marginBlockStart: {default: 32, [STACK]: 0}},
  words: {gridArea: 'words'},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 104, [STACK]: 84, [PHONE]: 60}, lineHeight: {default: '94px', [STACK]: '78px', [PHONE]: '55px'}, fontWeight: 500, letterSpacing: '-0.07em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 24, [PHONE]: 16}, color: 'inherit', fontSize: {default: 20, [PHONE]: 18}, lineHeight: {default: '29px', [PHONE]: '26px'}, maxWidth: 410, textWrap: 'pretty'},
  takeApart: {paddingBlockStart: {default: 104, [PHONE]: 80}},
  options: {gridArea: 'options', display: 'grid', gap: 22, paddingBlockEnd: {default: 64, [STACK]: 0}, maxWidth: 400},
  object: {gridArea: 'object', minWidth: 0},
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  objectSize: {height: {default: 700, [STACK]: 640, [PHONE]: 530}},
  part: {transitionProperty: 'transform, opacity', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)'},
  partName: {fontSize: 17, fontWeight: 650, letterSpacing: '-0.015em', fill: 'var(--color-text-primary)'},
  partNote: {fontSize: 15, fill: 'var(--color-text-secondary)'},
  dialEnds: {display: 'flex', justifyContent: 'space-between', fontSize: 15},
  ways: {display: 'flex', gap: {default: 10, [PHONE]: 8}, alignItems: 'center'},
  way: {width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 13, cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineOffset: 3, outlineColor: 'var(--color-text-primary)', boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.18)'},
  wayOn: {outlineWidth: 2},
  wayName: {marginInlineStart: 6, fontWeight: 600},
  buy: {display: 'flex', alignItems: 'center', gap: 16},
  cta: {height: 48, paddingInline: 24, fontSize: 17},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 650},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 88}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 68, [PHONE]: 44}, lineHeight: {default: '64px', [PHONE]: '42px'}, fontWeight: 500, letterSpacing: '-0.062em', textWrap: 'balance', maxWidth: 760},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '27px', maxWidth: 500, textWrap: 'pretty'},

  // ---- room ----
  room: {display: 'grid', gridTemplateColumns: {default: '320px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, marginBlockStart: 44, alignItems: 'start'},
  people: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockEnd: 14},
  person: {width: 30, height: 44, color: 'var(--color-text-primary)', opacity: 0.16},
  personIn: {opacity: 1},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12},
  window: {marginBlockStart: 18, paddingBlockStart: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  roomSay: {marginBlockStart: 22, fontSize: 24, lineHeight: '30px', letterSpacing: '-0.025em', minHeight: 60, textWrap: 'balance'},
  chart: {display: 'block', width: '100%', height: {default: 360, [PHONE]: 260}, overflow: 'visible'},
  axis: {fontSize: 14, fill: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- specs ----
  specs: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center', marginBlockStart: 40},
  list: {margin: 0},
  spec: {display: 'grid', gridTemplateColumns: {default: '128px minmax(0, 1fr)', [PHONE]: '104px minmax(0, 1fr)'}, columnGap: 16, paddingBlock: 15, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 17},
  specValue: {margin: 0, color: 'inherit'},
  dimText: {fontSize: 16, fontWeight: 600, fill: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums'},

  // ---- order ----
  shop: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 400px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 72, rowGap: 32, alignItems: 'center'},
  shelf: {display: 'block', width: '100%', height: {default: 440, [PHONE]: 280}, overflow: 'visible'},
  desk: {display: 'grid', gap: 22},
  total: {fontSize: 72, lineHeight: 1, fontWeight: 500, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums'},
  note: {marginBlockStart: 6, textWrap: 'balance'},
  form: {display: 'flex', alignItems: 'flex-end', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  done: {display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 18, lineHeight: '26px'},

  faq: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 24},
  question: {display: 'block', paddingBlock: 9, fontSize: 20, fontWeight: 550, letterSpacing: '-0.02em', textAlign: 'start'},
  answer: {margin: 0, paddingBlockEnd: 12, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 600, textWrap: 'pretty'},

  // ---- footer ----
  footer: {marginBlockStart: {default: 128, [PHONE]: 96}},
  wire: {display: 'block', width: '100%', height: {default: 150, [PHONE]: 110}, overflow: 'visible'},
  footRow: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 24, rowGap: 4, paddingBlock: 28},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= OBJECT GEOMETRY =============

const C = Math.cos(Math.PI / 6);
const ISO = \`matrix(\${C} 0.5 \${-C} 0.5 0 0)\`;

/** Outline of a rounded rectangle lying flat, seen from the drawing angle. */
function outline(width: number, depth: number, radius: number): string {
  const w = width / 2 - radius;
  const d = depth / 2 - radius;
  const points: string[] = [];
  [[w, d, 0], [-w, d, 90], [-w, -d, 180], [w, -d, 270]].forEach(([cx, cy, from]) => {
    for (let i = 0; i <= 12; i++) {
      const a = ((from + i * 7.5) * Math.PI) / 180;
      const x = cx + radius * Math.cos(a);
      const y = cy + radius * Math.sin(a);
      points.push(\`\${((x - y) * C).toFixed(1)} \${((x + y) * 0.5).toFixed(1)}\`);
    }
  });
  return \`M\${points.join('L')}Z\`;
}

interface Skin {
  top: string;
  left: string;
  right: string;
  corner: string;
}

/** One solid piece: two shaded sides, a bright front corner, and a top. */
function Slab({width, depth, radius, height, skin, children}: {width: number; depth: number; radius: number; height: number; skin: Skin; children?: ReactNode}) {
  const id = useId();
  const flat = outline(width, depth, radius);
  // The two outermost points of the outline: the side corners of the slab.
  const reach = (width / 2 + depth / 2 - 2 * radius + radius * Math.SQRT2) * C;
  const tilt = (width - depth) / 4;
  // Where the two visible sides meet, as a share of the slab's width on screen.
  const fold = 0.5 - ((width - depth) / 2 / (width + depth)) * 1;
  return (
    <g>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-reach} x2={reach} y1={0} y2={0}>
          <stop offset="0" stopColor={skin.left} />
          <stop offset={1 - fold - 0.1} stopColor={skin.left} />
          <stop offset={1 - fold} stopColor={skin.corner} />
          <stop offset={1 - fold + 0.1} stopColor={skin.right} />
          <stop offset="1" stopColor={skin.right} />
        </linearGradient>
      </defs>
      <g fill={\`url(#\${id})\`}>
        <path d={flat} />
        <path d={\`M\${-reach} \${-tilt}L\${reach} \${tilt}V\${tilt - height}L\${-reach} \${-tilt - height}Z\`} />
      </g>
      <g transform={\`translate(0 \${-height})\`}>
        <path d={flat} fill={skin.top} />
        <g transform={ISO}>{children}</g>
      </g>
    </g>
  );
}

const CELL: Skin = {top: '#E9E9E4', left: '#C9CAC4', right: '#9C9D97', corner: '#FFFFFF'};
const BOARD: Skin = {top: '#1F6B50', left: '#17523D', right: '#0F3A2B', corner: '#3C9575'};
const BAFFLE: Skin = {top: '#33353A', left: '#26282C', right: '#17181B', corner: '#5A5D64'};
const GLOW: Skin = {top: '#FFFFFF', left: '#F2F0EA', right: '#D4D1C8', corner: '#FFFFFF'};
const clothSkin = (cloth: string): Skin => ({
  top: cloth,
  left: \`color-mix(in srgb, \${cloth} 86%, black)\`,
  right: \`color-mix(in srgb, \${cloth} 68%, black)\`,
  corner: \`color-mix(in srgb, \${cloth} 80%, white)\`,
});
const KNOB: Skin = {top: '#E3BF72', left: '#C49A48', right: '#8F6A26', corner: '#FBE6B0'};

/** Resting height, pull distance, and where the name’s line starts, back to front. */
const STACK_Z = [
  {rest: 0, pull: -40, x: 206, y: -20},
  {rest: 30, pull: 86, x: 112, y: 6},
  {rest: 62, pull: 140, x: 148, y: 12},
  {rest: 82, pull: 196, x: 186, y: 22},
  {rest: 92, pull: 258, x: 206, y: 26},
  {rest: 99, pull: 318, x: 198, y: 14},
];

function Pieces({way, apart}: {way: Way; apart: number}) {
  const weave = useId();
  const isInside = apart > 0.12;
  const lift = (i: number) => ({transform: \`translateY(\${-(STACK_Z[i].rest + STACK_Z[i].pull * apart)}px)\`});
  const hide = {opacity: isInside ? 1 : 0};
  return (
    <>
      <g style={lift(0)} {...stylex.props(s.part)}>
        <Slab width={300} depth={180} radius={34} height={92} skin={way}>
          <rect x={-134} y={-74} width={268} height={148} rx={22} fill="#1B1C1E" />
          {[[-120, -60], [0, -64], [120, -60], [120, 60], [0, 64], [-120, 60]].map(([x, y]) => (
            <circle key={\`\${x}\${y}\`} cx={x} cy={y} r={6} fill="#A9ABA6" stroke="#5C5E5A" strokeWidth={2.5} />
          ))}
        </Slab>
      </g>
      <g style={{...lift(1), ...hide}} {...stylex.props(s.part)}>
        <Slab width={170} depth={88} radius={16} height={30} skin={CELL}>
          <rect x={-72} y={-32} width={112} height={64} rx={8} fill="none" stroke="#A3A49E" strokeWidth={3} />
          <text x={-16} y={10} textAnchor="middle" fontSize={28} fontWeight={700} fill="#55574F">
            20 h
          </text>
          <path d="M62 -18v18M53 -9h18" stroke="#55574F" strokeWidth={5} />
        </Slab>
      </g>
      <g style={{...lift(2), ...hide}} {...stylex.props(s.part)}>
        <Slab width={226} depth={116} radius={14} height={5} skin={BOARD}>
          <g fill="none" stroke="#4FA787" strokeWidth={2.5}>
            <path d="M-96 -30h50v-20M-96 -14h62M40 -46v22h56M-20 40v10h-60M50 34h46M50 46h22" />
          </g>
          <rect x={-32} y={-28} width={56} height={56} rx={4} fill="#17191B" />
          <circle cx={-22} cy={-18} r={3} fill="#6A6D70" />
          <rect x={46} y={-18} width={44} height={34} rx={3} fill="#D7D9D6" />
          <circle cx={68} cy={-1} r={8} fill="#8C8F8C" />
          <rect x={-94} y={14} width={38} height={26} rx={3} fill="#D9B45B" />
          <circle cx={36} cy={42} r={10} fill="#17191B" />
          <circle cx={36} cy={42} r={4} fill="#575B5E" />
          {[-88, -76, -64].map(x => (
            <rect key={x} x={x} y={-56} width={7} height={14} rx={1} fill="#E6D08D" />
          ))}
        </Slab>
      </g>
      <g style={{...lift(3), ...hide}} {...stylex.props(s.part)}>
        <Slab width={276} depth={156} radius={26} height={8} skin={BAFFLE}>
          <circle cx={-52} cy={0} r={64} fill="#1A1B1E" stroke="#6C7078" strokeWidth={4} />
          <circle cx={-52} cy={0} r={48} fill="#2C2E33" />
          <circle cx={-52} cy={0} r={19} fill="#50545B" />
          <circle cx={66} cy={-30} r={27} fill="#1A1B1E" stroke="#6C7078" strokeWidth={3} />
          <circle cx={66} cy={-30} r={12} fill="#C9A152" />
          <circle cx={92} cy={42} r={13} fill="#101113" />
        </Slab>
      </g>
      <g style={{...lift(4)}} {...stylex.props(s.part)}>
        <Slab width={300} depth={180} radius={34} height={7} skin={isInside ? GLOW : way}>
          <rect x={-134} y={-74} width={268} height={148} rx={22} fill={isInside ? 'var(--color-background-body)' : way.left} stroke={isInside ? '#D4D1C8' : 'none'} strokeWidth={3} />
        </Slab>
      </g>
      <g style={lift(5)} {...stylex.props(s.part)}>
        <Slab width={280} depth={160} radius={26} height={10} skin={clothSkin(way.cloth)}>
          <defs>
            <pattern id={weave} width={6} height={6} patternUnits="userSpaceOnUse">
              <path d="M0 1.500h3M3 4.500h3" stroke="#3A2E1A" strokeOpacity={0.3} strokeWidth={1.4} />
              <path d="M1.500 3v3M4.500 0v3" stroke="#FFFFFF" strokeOpacity={0.34} strokeWidth={1.4} />
            </pattern>
          </defs>
          <rect x={-140} y={-80} width={280} height={160} rx={26} fill={\`url(#\${weave})\`} />
        </Slab>
        <g transform={\`translate(\${(96 - 46) * C} \${(96 + 46) * 0.5 - 10})\`}>
          <Slab width={40} depth={40} radius={19.9} height={15} skin={KNOB}>
            <circle r={13} fill="none" stroke="#B08433" strokeWidth={1.500} />
            <path d="M0 -4v-11" stroke="#5C4210" strokeWidth={3} strokeLinecap="round" />
          </Slab>
        </g>
      </g>
    </>
  );
}

/** Perch from the front, 260 by 150, standing on y 0. */
function Front({way, isPlain = false}: {way: Way; isPlain?: boolean}) {
  const id = useId();
  const line = isPlain ? {stroke: 'var(--color-text-primary)', strokeWidth: 2.5} : {};
  return (
    <g>
      <defs>
        <linearGradient id={\`\${id}-metal\`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={way.corner} />
          <stop offset="0.14" stopColor={way.top} />
          <stop offset="1" stopColor={way.left} />
        </linearGradient>
        <radialGradient id={\`\${id}-brass\`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FBE6B0" />
          <stop offset="0.5" stopColor="#D6AC59" />
          <stop offset="1" stopColor="#8F6A26" />
        </radialGradient>
        <pattern id={\`\${id}-weave\`} width={5} height={5} patternUnits="userSpaceOnUse">
          <path d="M0 1.200h2.500M2.500 3.700h2.500" stroke="#3A2E1A" strokeOpacity={0.26} strokeWidth={1.2} />
          <path d="M1.200 2.500v2.500M3.700 0v2.500" stroke="#FFFFFF" strokeOpacity={0.36} strokeWidth={1.2} />
        </pattern>
      </defs>
      <path d="M-104 -6h30v6h-30ZM74 -6h30v6H74Z" fill="#1B1C1E" />
      <rect x={-130} y={-150} width={260} height={146} rx={20} fill={\`url(#\${id}-metal)\`} {...line} />
      <rect x={-119} y={-139} width={238} height={124} rx={11} fill={way.cloth} />
      <rect x={-119} y={-139} width={238} height={124} rx={11} fill={\`url(#\${id}-weave)\`} />
      <rect x={-119} y={-139} width={238} height={124} rx={11} fill="none" stroke={isPlain ? 'var(--color-text-primary)' : way.right} strokeWidth={isPlain ? 2 : 1.500} />
      <circle cx={88} cy={-43} r={17} fill="#000000" opacity={0.22} />
      <circle cx={87} cy={-45} r={16} fill={\`url(#\${id}-brass)\`} />
      <circle cx={87} cy={-45} r={11} fill="none" stroke="#8F6A26" strokeOpacity={0.6} />
    </g>
  );
}

function PerchMark() {
  return (
    <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden>
      <path d="M3 13.5c4-.5 5.5-3 6.2-6C10 4 12 2 15 2c3 0 5 1.8 5.3 4.2L24 7.8l-3.8 1.2C19.8 13.5 17 16 13 16 9 16 5.5 15.3 3 13.5Z" fill="currentColor" />
      <circle cx="16" cy="6" r="1.2" fill="var(--color-background-body)" />
      <path d="M1 18.5h24" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

// ============= SECTIONS =============

function WayPicker({way, onWay}: {way: Way; onWay: (id: WayId) => void}) {
  return (
    <div role="radiogroup" aria-label="Color" {...stylex.props(s.ways)}>
      {WAYS.map(item => {
        const isOn = item.id === way.id;
        return <button key={item.id} type="button" role="radio" aria-checked={isOn} aria-label={item.name} onClick={() => onWay(item.id)} style={{backgroundColor: item.top}} {...stylex.props(s.way, isOn && s.wayOn)} />;
      })}
      <span {...stylex.props(s.wayName)}>{way.name}</span>
    </div>
  );
}

function ObjectView({way, apart}: {way: Way; apart: number}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const view = isPhone ? {w: 470, h: 690, cx: 212} : {w: 660, h: 700, cx: 238};
  const spread = isPhone ? 0.84 : 1;
  const floor = view.h - 128 - (1 - apart) * 150;
  const names = {opacity: apart < 0.55 ? 0 : (apart - 0.55) / 0.45};
  return (
    <svg viewBox={\`0 0 \${view.w} \${view.h}\`} role="img" aria-label={apart > 0.5 ? 'Perch lying on its back, taken apart into six pieces' : 'Perch lying on its back, put together'} {...stylex.props(s.svg, s.objectSize)}>
      <g style={{transform: \`translate(\${view.cx}px, \${floor}px)\`}} {...stylex.props(s.part)}>
        <ellipse cx={0} cy={apart * 40 * spread + 10} rx={206} ry={112} fill="#000000" opacity={0.13} />
        <line x1={0} x2={0} y1={40} y2={-420 * apart * spread} stroke="var(--color-text-primary)" strokeWidth={1.5} strokeDasharray="2 7" opacity={names.opacity} />
        <Pieces way={way} apart={apart * spread} />
        <g style={names} {...stylex.props(s.part)}>
          {PARTS.map((part, i) => {
            const {rest, pull, x: start, y: drop} = STACK_Z[i];
            const y = -(rest + pull * apart * spread) + drop;
            return (
              <g key={part.id} transform={\`translate(0 \${y})\`}>
                <line x1={start} x2={isPhone ? start + 14 : 236} y1={0} y2={0} stroke="var(--color-text-primary)" strokeWidth={1.5} />
                <text x={isPhone ? start + 20 : 246} y={isPhone ? 7 : 1} style={isPhone ? {fontSize: 19} : undefined} {...stylex.props(s.partName)}>
                  {part.name}
                </text>
                {!isPhone && (
                  <text x={246} y={21} {...stylex.props(s.partNote)}>
                    {part.note}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

const CHIRP = 1000;
function airAt(hours: number, people: number, isOpen: boolean): number {
  const settle = isOpen ? 420 + people * 95 : 420 + people * 560;
  const pace = isOpen ? 2.2 : 0.55;
  return settle - (settle - 450) * Math.exp(-pace * hours);
}
const clock = (hours: number) => {
  const minutes = Math.round((9 + hours) * 60);
  const h = Math.floor(minutes / 60);
  return \`\${h > 12 ? h - 12 : h}:\${String(minutes % 60).padStart(2, '0')}\`;
};

function Room() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [people, setPeople] = useState(4);
  const [isOpen, setOpen] = useState(false);
  const w = isPhone ? 360 : 780;
  const h = isPhone ? 260 : 360;
  const top = 2600;
  const x = (hours: number) => (hours / 3) * (w - 44);
  const y = (ppm: number) => h - 28 - ((Math.min(top, ppm) - 400) / (top - 400)) * (h - 52);
  const steps = Array.from({length: 91}, (_, i) => i / 30);
  const line = steps.map(t => \`\${x(t).toFixed(1)} \${y(airAt(t, people, isOpen)).toFixed(1)}\`).join('L');
  const crossing = steps.find(t => airAt(t, people, isOpen) >= CHIRP);
  const end = airAt(3, people, isOpen);
  const say = crossing == null ? 'The air stays fresh all morning. Perch keeps quiet.' : \`Perch chirps at \${clock(crossing)}. Someone opens a window.\`;
  return (
    <div {...stylex.props(s.room)}>
      <div>
        <div aria-hidden {...stylex.props(s.people)}>
          {Array.from({length: 8}, (_, i) => {
            const isIn = i < people;
            return (
              <svg key={i} viewBox="0 0 30 44" fill="currentColor" {...stylex.props(s.person, isIn && s.personIn)}>
                <circle cx="15" cy="9" r="8" />
                <path d="M1 44V33a14 14 0 0 1 28 0v11Z" />
              </svg>
            );
          })}
        </div>
        <div {...stylex.props(s.dialHead)}>
          <span>People in the room</span>
          <span {...stylex.props(s.strong, s.num)}>{people}</span>
        </div>
        <Slider label="People in the room" isLabelHidden valueDisplay="none" min={1} max={8} value={people} onChange={setPeople} />
        <div {...stylex.props(s.window)}>
          <Switch label="Window open" labelPosition="start" labelSpacing="spread" width="100%" value={isOpen} onChange={setOpen} />
        </div>
        <div role="status" {...stylex.props(s.roomSay)}>
          {say}
        </div>
      </div>
      <svg viewBox={\`0 0 \${w} \${h}\`} role="img" aria-label={\`Carbon dioxide over three hours, ending at \${Math.round(end)} parts per million\`} {...stylex.props(s.chart)}>
        <rect x={0} y={y(top)} width={x(3)} height={y(CHIRP) - y(top)} fill="var(--ph-shell)" opacity={0.32} />
        {[400, CHIRP, 2000].map(ppm => (
          <g key={ppm}>
            <line x1={0} x2={x(3)} y1={y(ppm)} y2={y(ppm)} stroke="var(--color-text-primary)" strokeOpacity={ppm === CHIRP ? 0.9 : 0.18} strokeWidth={ppm === CHIRP ? 1.5 : 1} />
            <text x={x(3) + 6} y={y(ppm) + 5} {...stylex.props(s.axis)}>
              {ppm.toLocaleString('en-US')}
            </text>
          </g>
        ))}
        {[0, 1, 2, 3].map(hour => (
          <text key={hour} x={x(hour)} y={h - 4} textAnchor={hour === 0 ? 'start' : 'middle'} {...stylex.props(s.axis)}>
            {clock(hour)}
          </text>
        ))}
        <path d={\`M\${line}\`} fill="none" stroke="var(--color-text-primary)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        {crossing != null && (
          <g transform={\`translate(\${x(crossing)} \${y(CHIRP)})\`}>
            <circle r={13} fill="var(--ph-shell)" stroke="var(--color-text-primary)" strokeWidth={3} />
            <g fill="none" stroke="var(--color-text-primary)" strokeWidth={3} strokeLinecap="round">
              <path d="M-16 -22a30 30 0 0 1 32 0M-24 -34a46 46 0 0 1 48 0" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

function Elevation({way}: {way: Way}) {
  const line = {stroke: 'var(--color-text-primary)', strokeWidth: 1.5, fill: 'none'};
  return (
    <svg viewBox="0 0 560 330" role="img" aria-label="Front view, 260 millimetres wide and 150 millimetres tall" {...stylex.props(s.svg)}>
      <g transform="translate(252 230) scale(1.2)">
        <Front way={way} isPlain />
      </g>
      <g style={line}>
        <path d="M96 246v36M408 246v36M96 272h312M106 266l-10 6 10 6M398 266l10 6-10 6" />
        <path d="M422 50h36M422 230h36M448 50v180M442 60l6-10 6 10M442 220l6 10 6-10" />
      </g>
      <text x={252} y={304} textAnchor="middle" {...stylex.props(s.dimText)}>
        260 mm
      </text>
      <text x={462} y={146} {...stylex.props(s.dimText)}>
        150 mm
      </text>
    </svg>
  );
}

const SHELF: Record<PackId, {x: number; y: number; k: number}[]> = {
  '1': [{x: 330, y: 330, k: 1.75}],
  '2': [{x: 165, y: 310, k: 1.12}, {x: 495, y: 310, k: 1.12}],
  '4': [{x: 170, y: 190, k: 1.08}, {x: 490, y: 190, k: 1.08}, {x: 170, y: 410, k: 1.08}, {x: 490, y: 410, k: 1.08}],
};

function Shop({way, onWay, inputRef}: {way: Way; onWay: (id: WayId) => void; inputRef: RefObject<HTMLInputElement | null>}) {
  const [pack, setPack] = useState<PackId>('2');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isDone, setDone] = useState(false);
  const {count, price, note} = PACKS[pack];
  const saved = count * PACKS['1'].price - price;
  return (
    <div {...stylex.props(s.shop)}>
      <svg viewBox="0 0 660 440" role="img" aria-label={\`\${count} Perch in \${way.name}\`} {...stylex.props(s.shelf)}>
        {SHELF[pack].map(({x, y, k}) => (
          <g key={\`\${pack}-\${x}-\${y}\`} transform={\`translate(\${x} \${y}) scale(\${k})\`}>
            <ellipse cx={0} cy={2} rx={136} ry={9} fill="#000000" opacity={0.2} />
            <Front way={way} />
          </g>
        ))}
      </svg>
      <div {...stylex.props(s.desk)}>
        <h2 {...stylex.props(s.h2)}>Take one home</h2>
        <WayPicker way={way} onWay={onWay} />
        <SegmentedControl label="How many" layout="fill" value={pack} onChange={value => setPack(value as PackId)}>
          <SegmentedControlItem value="1" label="One" />
          <SegmentedControlItem value="2" label="Two" />
          <SegmentedControlItem value="4" label="Four" />
        </SegmentedControl>
        <div>
          <div aria-live="polite" {...stylex.props(s.total)}>
            \${price}
          </div>
          <div {...stylex.props(s.quiet, s.note)}>
            {note}
            {saved > 0 ? \`, and $\${saved} less than buying them one by one\` : ''}
          </div>
        </div>
        {isDone ? (
          <div role="status" {...stylex.props(s.done)}>
            <Icon icon={CheckIcon} size="md" color="accent" />
            <span>
              {count === 1 ? 'One' : count === 2 ? 'Two' : 'Four'} in {way.name}, held for you. We will write to {email.trim()} when they ship in March.
            </span>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={event => {
              event.preventDefault();
              if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setDone(true);
              else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
            }}
            {...stylex.props(s.form)}>
            <div {...stylex.props(s.grow)}>
              <TextInput
                ref={inputRef}
                type="email"
                label="Email"
                isLabelHidden
                placeholder="you@home.com"
                value={email}
                onChange={value => {
                  setEmail(value);
                  setError('');
                }}
                status={error ? {type: 'error', message: error} : undefined}
                controlStyle={{height: 48}}
                width="100%"
              />
            </div>
            <Button type="submit" variant="primary" label="Reserve" xstyle={s.cta} />
          </form>
        )}
        <div {...stylex.props(s.quiet)}>You pay when it ships. Send it back within 30 days if the room was fine all along.</div>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function HardwareProductLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [wayId, setWayId] = useState<WayId>('dove');
  const [apart, setApart] = useState(100);
  const insideRef = useRef<HTMLElement>(null);
  const roomRef = useRef<HTMLElement>(null);
  const specRef = useRef<HTMLElement>(null);
  const shopRef = useRef<HTMLElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const way = WAYS.find(item => item.id === wayId) ?? WAYS[0];
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Inside', onClick: () => go(insideRef)},
    {label: 'What it does', onClick: () => go(roomRef)},
    {label: 'Details', onClick: () => go(specRef)},
  ];
  const buy = () => {
    go(shopRef);
    emailRef.current?.focus({preventScroll: true});
  };
  const theme = {
    '--color-accent': way.accent,
    '--color-text-accent': way.accent,
    '--color-on-accent': way.onAccent,
    '--color-background-body': way.page,
    '--color-background-surface': 'light-dark(rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.07))',
    '--color-text-primary': 'light-dark(#1A181F, #F3F0EA)',
    '--color-text-secondary': way.quiet,
    '--color-border': 'light-dark(rgba(26, 24, 31, 0.2), rgba(243, 240, 234, 0.2))',
    '--ph-shell': way.top,
  } as CSSProperties;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <PerchMark />
                Perch
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Reserve" onClick={buy} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.wrap, s.hero, s.heroTight)}>
                <div {...stylex.props(s.words)}>
                  <h1 {...stylex.props(s.headline)}>A canary with a good voice</h1>
                  <p {...stylex.props(s.lede)}>Perch plays your music and reads the air. When the room goes stale it chirps, about an hour before your head would tell you.</p>
                </div>
                <img src={HERO_PHOTO} alt="Perch in Dove: a silver aluminum speaker with an oat wool front and a brass dial, on an oak cabinet" {...stylex.props(s.heroPhoto)} />
                <div {...stylex.props(s.buy, s.heroOptions)}>
                  <Button variant="primary" label="Reserve for $249" onClick={buy} xstyle={s.cta} />
                  <span {...stylex.props(s.quiet)}>Ships in March</span>
                </div>
              </section>

              <section ref={insideRef} {...stylex.props(s.wrap, s.hero, s.takeApart)}>
                <div {...stylex.props(s.words)}>
                  <h2 {...stylex.props(s.h2)}>Six parts, and you can reach them all</h2>
                  <p {...stylex.props(s.sub)}>Lay it on its back, turn six screws, and it opens. Every part is for sale on its own.</p>
                </div>
                <div {...stylex.props(s.object)}>
                  <ObjectView way={way} apart={apart / 100} />
                </div>
                <div {...stylex.props(s.options)}>
                  <div>
                    <div {...stylex.props(s.dialEnds)}>
                      <span>Together</span>
                      <span>Apart</span>
                    </div>
                    <Slider label="Take it apart" isLabelHidden valueDisplay="none" min={0} max={100} value={apart} onChange={setApart} formatValue={value => \`\${value}% apart\`} />
                  </div>
                  <WayPicker way={way} onWay={setWayId} />
                </div>
              </section>

              <section ref={roomRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Fill the room and see when it speaks up</h2>
                <Room />
              </section>

              <section ref={specRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Smaller than a shoebox</h2>
                <div {...stylex.props(s.specs)}>
                  <Elevation way={way} />
                  <dl {...stylex.props(s.list)}>
                    {SPECS.map(({name, value}) => (
                      <div key={name} {...stylex.props(s.spec)}>
                        <dt {...stylex.props(s.strong)}>{name}</dt>
                        <dd {...stylex.props(s.specValue)}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>

              <section ref={shopRef} {...stylex.props(s.wrap, s.section)}>
                <Shop way={way} onWay={setWayId} inputRef={emailRef} />
              </section>

              <section {...stylex.props(s.wrap, s.section, s.faq)}>
                <h2 {...stylex.props(s.h2)}>Fair questions</h2>
                <CollapsibleGroup type="multiple" defaultValue={['mic']} hasDividers density="spacious">
                  {QUESTIONS.map(({id, q, a}) => (
                    <Collapsible key={id} value={id} trigger={<span {...stylex.props(s.question)}>{q}</span>}>
                      <p {...stylex.props(s.answer)}>{a}</p>
                    </Collapsible>
                  ))}
                </CollapsibleGroup>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <svg viewBox={isPhone ? '0 0 390 110' : '0 0 1440 150'} aria-hidden preserveAspectRatio="xMidYMax meet" {...stylex.props(s.wire)}>
                <path d={isPhone ? 'M-20 88Q195 104 410 88' : 'M-600 100Q720 160 2040 100'} fill="none" stroke="var(--color-text-primary)" strokeWidth={3} />
                {WAYS.map((item, i) => (
                  <g key={item.id} transform={isPhone ? \`translate(\${[44, 104, 196, 266, 338][i]} \${[91, 94, 96, 95, 93][i]}) scale(0.2)\` : \`translate(\${[300, 420, 700, 1000, 1120][i]} \${[119, 124, 130, 127, 124][i]}) scale(0.34)\`}>
                    <Front way={item} />
                  </g>
                ))}
              </svg>
              <div {...stylex.props(s.wrap, s.footRow)}>
                <span>Three-year warranty. Every part for sale.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Help', 'Repair guide', 'Shipping', 'Privacy'].map(link => (
                    <a key={link} href="#hardware-product-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};