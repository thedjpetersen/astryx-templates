var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * API Platform Landing — the home page for Parcelrate, one call that returns
 * live shipping prices from every carrier.
 *
 * Frame: LayoutHeader (mark, links, key) | LayoutContent, one scrolling page:
 * the box, the desk joined to it, the four calls, the price of a call, ninety
 * days of uptime, footer.
 *
 * The hero is the request itself. You size a cardboard box, and the drawing,
 * the code, and the carrier prices all follow. Picking a price prints it on
 * the label, which is drawn at true scale on the box.
 *
 * Responsive contract:
 * - >=1040px: headline beside the box; the desk has three columns.
 * - 641-1039px: headline above the box; the desk has two columns.
 * - <=640px: everything stacks, the uptime strip shows 45 days, links move to
 *   a menu.
 *
 * Container policy: the desk is one panel split by rules. Calls are rows.
 *
 * Fixture policy: six cities, four carriers, and fixed rate math. No network,
 * clocks, or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {CheckIcon, CopyIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

const CITIES = [
  {id: '97205', name: 'Portland, OR', x: 0, y: 1.2},
  {id: '80202', name: 'Denver, CO', x: 2.6, y: 2.6},
  {id: '78701', name: 'Austin, TX', x: 3.7, y: 4.6},
  {id: '60607', name: 'Chicago, IL', x: 4.9, y: 2},
  {id: '33130', name: 'Miami, FL', x: 6.6, y: 5.4},
  {id: '11201', name: 'Brooklyn, NY', x: 7.4, y: 2},
];
const cityOf = (id: string) => CITIES.find(city => city.id === id) ?? CITIES[0];

interface Service {
  id: string;
  carrier: string;
  service: string;
  base: number;
  perPound: number;
  perZone: number;
  days: (zones: number) => number;
  /** Cubic inches that count as one pound. */
  bulk: number;
}
const SERVICES: Service[] = [
  {id: 'np', carrier: 'Northpost', service: 'Ground', base: 4.1, perPound: 0.34, perZone: 0.42, days: zones => 2 + Math.ceil(zones / 2), bulk: 166},
  {id: 'sk', carrier: 'Skylark', service: 'Two day', base: 9.6, perPound: 0.72, perZone: 0.86, days: () => 2, bulk: 139},
  {id: 'dl', carrier: 'Dash Line', service: 'Economy', base: 3.2, perPound: 0.46, perZone: 0.5, days: zones => 3 + Math.ceil(zones / 2), bulk: 194},
  {id: 'bf', carrier: 'Bluefin', service: 'Overnight', base: 24.5, perPound: 1.45, perZone: 1.6, days: () => 1, bulk: 139},
];

interface Parcel {
  from: string;
  to: string;
  length: number;
  width: number;
  height: number;
  weight: number;
}
interface Rate {
  id: string;
  carrier: string;
  service: string;
  price: number;
  days: number;
}

function ratesFor(parcel: Parcel): Rate[] {
  const a = cityOf(parcel.from);
  const b = cityOf(parcel.to);
  const zones = Math.max(1, Math.round(Math.hypot(a.x - b.x, a.y - b.y)));
  const volume = parcel.length * parcel.width * parcel.height;
  return SERVICES.map(({id, carrier, service, base, perPound, perZone, days, bulk}) => {
    const pounds = Math.max(parcel.weight, volume / bulk);
    return {id, carrier, service, price: Math.round((base + pounds * perPound + zones * perZone + pounds * zones * 0.035) * 100) / 100, days: days(zones)};
  });
}
const usd = (value: number) => \`$\${value.toFixed(2)}\`;
const daysText = (days: number) => (days === 1 ? 'Tomorrow' : \`\${days} days\`);

type Lang = 'curl' | 'node' | 'python';
const LANGS: Record<Lang, {label: string; language: string}> = {
  curl: {label: 'curl', language: 'bash'},
  node: {label: 'Node', language: 'typescript'},
  python: {label: 'Python', language: 'python'},
};
function codeFor(lang: Lang, {from, to, length, width, height, weight}: Parcel): string {
  if (lang === 'curl') return \`curl api.parcelrate.dev/v1/rates \\\\\\n  -u $PARCELRATE_KEY: \\\\\\n  -d from=\${from} \\\\\\n  -d to=\${to} \\\\\\n  -d size=\${length}x\${width}x\${height} \\\\\\n  -d weight=\${weight}\`;
  if (lang === 'node') return \`const rates = await parcelrate.rates({\\n  from: '\${from}',\\n  to: '\${to}',\\n  size: [\${length}, \${width}, \${height}],\\n  weight: \${weight},\\n});\`;
  return \`rates = parcelrate.rates(\\n    origin="\${from}",\\n    to="\${to}",\\n    size=(\${length}, \${width}, \${height}),\\n    weight=\${weight},\\n)\`;
}

const CALLS = [
  {id: 'rates', path: '/v1/rates', job: 'Get every price', note: 'Send a size, a weight, and two postcodes.', ms: 91, code: '{\\n  "rates": [\\n    { "id": "rt_6Kd2", "carrier": "dash_line", "price": 9.42, "days": 5 },\\n    { "id": "rt_9sW1", "carrier": "northpost", "price": 9.87, "days": 4 }\\n  ]\\n}'},
  {id: 'labels', path: '/v1/labels', job: 'Buy a label', note: 'Send a rate id. You get a file your printer already understands.', ms: 240, code: '{\\n  "id": "lb_41Tz",\\n  "tracking": "NP 7731 0924 5518",\\n  "file": "https://files.parcelrate.dev/lb_41Tz.zpl",\\n  "paid": 9.87\\n}'},
  {id: 'tracks', path: '/v1/tracks', job: 'Follow the box', note: 'One set of words for every carrier, sent to you as it changes.', ms: 64, code: '{\\n  "tracking": "NP 7731 0924 5518",\\n  "status": "out_for_delivery",\\n  "city": "Brooklyn, NY",\\n  "due": "Thursday by 6 pm"\\n}'},
  {id: 'returns', path: '/v1/returns', job: 'Bring it back', note: 'Your customer gets a code to show at the counter. No printer needed.', ms: 180, code: '{\\n  "id": "re_08Qa",\\n  "code": "PR-4482-KD",\\n  "drop_off": ["Northpost", "Dash Line"],\\n  "good_until": "30 days from now"\\n}'},
];

/** Dollars per call. Each step prices only the calls inside it. */
const STEPS = [
  {upTo: 1_000, each: 0},
  {upTo: 50_000, each: 0.012},
  {upTo: 500_000, each: 0.007},
  {upTo: 10_000_000, each: 0.003},
];
function billFor(calls: number): number {
  let bill = 0;
  let floor = 0;
  for (const {upTo, each} of STEPS) {
    bill += Math.max(0, Math.min(calls, upTo) - floor) * each;
    floor = upTo;
  }
  return bill;
}
const shortCount = (n: number) => (n >= 1e6 ? \`\${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} million\` : n.toLocaleString('en-US'));

const BAD_DAYS: Record<number, string> = {
  31: '59 days ago: rates were slow for 11 minutes. One carrier stopped answering and we waited too long for it.',
  72: '18 days ago: labels failed for 4 minutes after a release. We undid it.',
};
const DAYS = 90;
const TEST_KEY = 'pr_test_7Hq2mVx09KdLw4Zt';

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#2238D6, #9DAAFF)',
  '--color-text-accent': 'light-dark(#2238D6, #A9B5FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1240)',
  '--color-accent-muted': 'light-dark(rgba(34, 56, 214, 0.09), rgba(157, 170, 255, 0.15))',
  '--color-background-body': 'light-dark(#F5F5F3, #0F1017)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191B26)',
  '--color-background-card': 'light-dark(#FFFFFF, #191B26)',
  '--color-text-secondary': 'light-dark(#595B66, #A6A9BA)',
  '--pr-blue': 'light-dark(#2238D6, #1C2DB0)',
  '--pr-kraft': '#D6A871',
  '--pr-kraft-left': '#BE8E57',
  '--pr-kraft-right': '#A27443',
  '--pr-tape': '#E9CFA4',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--pr-blue)', color: '#FFFFFF'},
  header: {colorScheme: 'dark', display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 750, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {backgroundColor: 'var(--pr-blue)', color: '#FFFFFF', paddingBlockEnd: {default: 96, [PHONE]: 72}},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 620px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 32, alignItems: 'center'},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 84, [STACK]: 72, [PHONE]: 50}, lineHeight: {default: '80px', [STACK]: '70px', [PHONE]: '48px'}, fontWeight: 720, letterSpacing: '-0.058em', textWrap: 'balance', paddingBlockStart: {default: 0, [STACK]: 32, [PHONE]: 18}},
  lede: {margin: 0, marginBlockStart: 20, color: 'rgba(255,255,255,0.88)', fontSize: {default: 19, [PHONE]: 17}, lineHeight: {default: '28px', [PHONE]: '26px'}, maxWidth: 470, textWrap: 'pretty'},
  keyRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBlockStart: 24, minHeight: 44, colorScheme: 'dark'},
  cta: {height: 44, paddingInline: 20, fontSize: 16},
  key: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, paddingInline: 16, borderWidth: 0, borderRadius: 8, backgroundColor: '#FFFFFF', color: '#141735', fontFamily: 'var(--font-family-code)', fontSize: 14, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: '#FFFFFF', outlineOffset: 2},
  boxSvg: {display: 'block', width: '100%', height: {default: 430, [STACK]: 380, [PHONE]: 300}},
  dim: {fill: '#FFFFFF', fontSize: 17, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- desk ----
  desk: {
    display: 'grid',
    gridTemplateColumns: {default: '330px minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    marginBlockStart: {default: -96, [PHONE]: -72},
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'var(--shadow-high)',
  },
  side: {minWidth: 0, padding: {default: 24, [PHONE]: 18}, borderColor: 'var(--color-border)', borderStyle: 'solid', borderWidth: 0},
  sideMid: {borderInlineStartWidth: {default: 1, [PHONE]: 0}, borderBlockStartWidth: {default: 0, [PHONE]: 1}},
  sideEnd: {borderInlineStartWidth: {default: 1, [STACK]: 0}, borderBlockStartWidth: {default: 0, [STACK]: 1}, gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  sideTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, marginBlockEnd: 14},
  sideTitle: {margin: 0, color: 'inherit', fontSize: 16, lineHeight: '22px', fontWeight: 650},
  codeNote: {margin: 0, marginBlockStart: 12, textWrap: 'pretty'},
  status: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 4},
  places: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10, marginBlockEnd: 14},
  dial: {marginBlockEnd: 6},
  dialHead: {display: 'flex', justifyContent: 'space-between', fontSize: 15},
  strong: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 14, lineHeight: '20px'},
  rate: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto auto',
    columnGap: 14,
    alignItems: 'center',
    width: '100%',
    minHeight: 58,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  radio: {width: 18, height: 18, borderRadius: '50%', borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)'},
  radioOn: {borderWidth: 6, borderColor: 'var(--color-accent)'},
  price: {fontSize: 21, fontWeight: 700, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums', minWidth: 74, textAlign: 'end'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 80}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 54, [PHONE]: 38}, lineHeight: {default: '54px', [PHONE]: '39px'}, fontWeight: 720, letterSpacing: '-0.05em', textWrap: 'balance', maxWidth: 680},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 540, textWrap: 'pretty'},

  // ---- calls ----
  calls: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 24, marginBlockStart: 36, alignItems: 'start'},
  call: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 16,
    rowGap: 2,
    width: '100%',
    paddingBlock: 18,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  callOn: {borderColor: 'var(--color-accent)', boxShadow: 'inset 0 1px 0 var(--color-accent)', color: 'var(--color-text-primary)'},
  callJob: {fontSize: 23, lineHeight: '30px', fontWeight: 650, letterSpacing: '-0.025em', color: 'var(--color-text-primary)'},
  callPath: {fontFamily: 'var(--font-family-code)', fontSize: 14, alignSelf: 'center', textAlign: 'end'},
  callNote: {gridColumn: '1 / -1', textWrap: 'pretty'},
  answer: {display: 'grid', gap: 10},

  // ---- price ----
  volume: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24, marginBlockStart: 36},
  big: {fontSize: {default: 88, [PHONE]: 60}, lineHeight: 1, fontWeight: 720, letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  chart: {display: 'block', width: '100%', height: {default: 240, [PHONE]: 190}, marginBlockStart: 20, marginBlockEnd: 10, overflow: 'visible'},
  axis: {fontSize: 14, fill: 'var(--color-text-secondary)'},

  // ---- uptime ----
  strip: {display: 'flex', gap: {default: 4, [STACK]: 3}, height: 88, marginBlockStart: 32},
  day: {flexGrow: 1, flexBasis: 0, minWidth: 0, height: '100%', borderRadius: 2, backgroundColor: 'var(--color-accent)', opacity: 0.85},
  dayBad: {backgroundColor: 'var(--pr-kraft)', opacity: 1, padding: 0, borderWidth: 0, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 2}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  dayOn: {outlineWidth: 2},
  dayLate: {display: {default: 'block', [PHONE]: 'none'}},
  stripFoot: {display: 'flex', justifyContent: 'space-between', gap: 16, marginBlockStart: 10, fontSize: 14, color: 'var(--color-text-secondary)'},
  story: {marginBlockStart: 14, minHeight: 52},

  // ---- footer ----
  footer: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 128, [PHONE]: 80}, backgroundColor: 'var(--pr-kraft)', color: '#2B1B0A', colorScheme: 'light'},
  tape: {display: 'block', width: '100%', height: 96},
  tapeText: {fontSize: 30, fontWeight: 800, letterSpacing: '-0.03em', fill: '#2238D6'},
  footIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'}, gap: 28, alignItems: 'end', paddingBlock: {default: 56, [PHONE]: 40}},
  footLead: {margin: 0, color: 'inherit', fontSize: {default: 38, [PHONE]: 30}, lineHeight: 1.05, fontWeight: 720, letterSpacing: '-0.045em', maxWidth: 480, textWrap: 'balance'},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', paddingBlock: 4, textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= THE BOX =============

const COS = Math.cos(Math.PI / 6);
type Point = [number, number];

function BoxDrawing({parcel, rate, view}: {parcel: Parcel; rate: Rate; view: {w: number; h: number}}) {
  const {length: l, width: w, height: h} = parcel;
  // Largest scale that keeps the box and its measurements in the frame.
  const scale = Math.min(34, (view.w - 120) / ((l + w) * COS), (view.h - 70) / ((l + w) * 0.5 + h));
  const cx = view.w / 2 - ((l - w) * COS * scale) / 2;
  const cy = view.h / 2 - (((l + w) * 0.5 - h) * scale) / 2 + 2;
  const at = (x: number, y: number, z: number): Point => [cx + (x - y) * COS * scale, cy + ((x + y) * 0.5 - z) * scale];
  const poly = (...points: Point[]) => points.map(point => point.map(n => n.toFixed(1)).join(',')).join(' ');
  const mid = (a: Point, b: Point, dx: number, dy: number): Point => [(a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy];
  const [ox, oy] = at(0, 0, h);
  const tape = Math.min(2, w * 0.24);
  // A real 4 by 6 inch label, smaller only when the box is.
  const labelL = Math.min(6, l * 0.62);
  const labelW = labelL * (2 / 3) > w * 0.78 ? w * 0.78 : labelL * (2 / 3);
  const labelScale = Math.min(labelL / 6, labelW / 4);
  const [lx, ly] = at(l * 0.5 - 3 * labelScale, w * 0.5 - 2 * labelScale, h);
  const top = \`matrix(\${COS} 0.5 \${-COS} 0.5 \${lx} \${ly}) scale(\${(scale * labelScale) / 40})\`;
  const to = cityOf(parcel.to);
  const bottom = at(l, w, 0);
  const leftPoint = at(0, w, 0);
  const rightPoint = at(l, 0, 0);
  const lengthAt = mid(leftPoint, bottom, -14, 26);
  const widthAt = mid(bottom, rightPoint, 14, 26);
  const heightAt = mid(at(l, 0, 0), at(l, 0, h), 12, 6);
  return (
    <svg viewBox={\`0 0 \${view.w} \${view.h}\`} role="img" aria-label={\`Cardboard box, \${l} by \${w} by \${h} inches, with a label to \${to.name}\`} {...stylex.props(s.boxSvg)}>
      <polygon points={poly(at(-0.2, w + 0.7, 0), at(l + 0.7, w + 0.7, 0), at(l + 0.7, -0.2, 0), at(0, 0, 0))} fill="#000000" opacity={0.2} />
      <polygon points={poly(at(0, w, h), at(l, w, h), at(l, w, 0), at(0, w, 0))} fill="var(--pr-kraft-left)" />
      <polygon points={poly(at(l, w, h), at(l, 0, h), at(l, 0, 0), at(l, w, 0))} fill="var(--pr-kraft-right)" />
      <polygon points={poly(at(0, 0, h), at(l, 0, h), at(l, w, h), at(0, w, h))} fill="var(--pr-kraft)" />
      <polygon points={poly(at(0, w / 2 - tape / 2, h), at(l, w / 2 - tape / 2, h), at(l, w / 2 + tape / 2, h), at(0, w / 2 + tape / 2, h))} fill="var(--pr-tape)" />
      <polygon points={poly(at(l, w / 2 - tape / 2, h), at(l, w / 2 + tape / 2, h), at(l, w / 2 + tape / 2, h - Math.min(2, h * 0.4)), at(l, w / 2 - tape / 2, h - Math.min(2, h * 0.4)))} fill="#CDAE7F" />
      <line x1={ox + (0 - w / 2) * COS * scale} y1={oy + (w / 2) * 0.5 * scale} x2={ox + (l - w / 2) * COS * scale} y2={oy + (l + w / 2) * 0.5 * scale} stroke="#A98253" strokeWidth={1} opacity={0.7} />
      <g transform={top}>
        <rect width={240} height={160} rx={4} fill="#FFFFFF" />
        <rect x={0} y={0} width={240} height={34} rx={4} fill="#141735" />
        <text x={12} y={24} fill="#FFFFFF" fontSize={19} fontWeight={750} letterSpacing="-0.03em">
          {rate.carrier}
        </text>
        <text x={228} y={23} textAnchor="end" fill="#FFFFFF" fontSize={15} fontWeight={600}>
          {rate.service}
        </text>
        <text x={12} y={60} fill="#141735" fontSize={18} fontWeight={650} letterSpacing="-0.02em">
          {to.name}
        </text>
        <text x={12} y={88} fill="#141735" fontSize={27} fontWeight={800} letterSpacing="-0.03em">
          {to.id}
        </text>
        <text x={228} y={88} textAnchor="end" fill="#141735" fontSize={20} fontWeight={650}>
          {parcel.weight} lb
        </text>
        {Array.from({length: 36}, (_, i) => {
          const digit = Number(to.id[i % 5]) + i * 3 + Math.round(rate.price * 7);
          return <rect key={i} x={12 + i * 6} y={100} width={1.4 + (digit % 4) * 1.1} height={48} fill="#141735" />;
        })}
      </g>
      <g stroke="#FFFFFF" strokeWidth={1.5} opacity={0.75}>
        <line x1={leftPoint[0] - 6} y1={leftPoint[1] + 11} x2={bottom[0] - 6} y2={bottom[1] + 11} />
        <line x1={bottom[0] + 6} y1={bottom[1] + 11} x2={rightPoint[0] + 6} y2={rightPoint[1] + 11} />
        <line x1={rightPoint[0] + 12} y1={rightPoint[1] - 2} x2={rightPoint[0] + 12} y2={rightPoint[1] - h * scale + 2} />
      </g>
      <text x={lengthAt[0]} y={lengthAt[1] + 8} textAnchor="end" {...stylex.props(s.dim)}>
        {l} in
      </text>
      <text x={widthAt[0]} y={widthAt[1] + 8} {...stylex.props(s.dim)}>
        {w} in
      </text>
      <text x={heightAt[0] + 10} y={heightAt[1]} {...stylex.props(s.dim)}>
        {h} in
      </text>
    </svg>
  );
}

function ParcelrateMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <polygon points="12,1 23,7 12,13 1,7" fill="var(--pr-kraft)" />
      <polygon points="1,8.6 11.2,14.2 11.2,23 1,17.4" fill="#FFFFFF" />
      <polygon points="23,8.6 12.8,14.2 12.8,23 23,17.4" fill="#FFFFFF" opacity="0.6" />
    </svg>
  );
}

// ============= PIECES =============

function useCopied(text: string): [boolean, () => void] {
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = () => {
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
  };
  return [isCopied, copy];
}

function TestKey({isShown, onShow}: {isShown: boolean; onShow: () => void}) {
  const [isCopied, copy] = useCopied(TEST_KEY);
  if (!isShown) {
    return (
      <div style={{'--color-accent': '#FFFFFF', '--color-on-accent': '#1A2BB0'} as CSSProperties} {...stylex.props(s.keyRow)}>
        <Button variant="primary" label="Get a test key" onClick={onShow} xstyle={s.cta} />
      </div>
    );
  }
  return (
    <div role="status" {...stylex.props(s.keyRow)}>
      <button type="button" aria-label={isCopied ? 'Copied' : 'Copy your test key'} onClick={copy} {...stylex.props(s.key)}>
        {TEST_KEY}
        <Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />
      </button>
      <span>Good for 1,000 calls. No card.</span>
    </div>
  );
}

const DIALS: {id: 'length' | 'width' | 'height' | 'weight'; label: string; unit: string; min: number; max: number}[] = [
  {id: 'length', label: 'Length', unit: 'in', min: 5, max: 36},
  {id: 'width', label: 'Width', unit: 'in', min: 4, max: 24},
  {id: 'height', label: 'Height', unit: 'in', min: 1, max: 24},
  {id: 'weight', label: 'Weight', unit: 'lb', min: 1, max: 50},
];

function Desk({parcel, onParcel, rates, picked, onPick}: {parcel: Parcel; onParcel: (patch: Partial<Parcel>) => void; rates: Rate[]; picked: string; onPick: (id: string) => void}) {
  const [lang, setLang] = useState<Lang>('curl');
  const [order, setOrder] = useState<'price' | 'days'>('price');
  const sorted = [...rates].sort((a, b) => (order === 'price' ? a.price - b.price : a.days - b.days || a.price - b.price));
  const options = CITIES.map(city => ({value: city.id, label: city.name}));
  const spread = Math.max(...rates.map(rate => rate.price)) - Math.min(...rates.map(rate => rate.price));
  return (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.side)}>
        <div {...stylex.props(s.places)}>
          <Selector label="From" options={options.filter(option => option.value !== parcel.to)} value={parcel.from} onChange={value => onParcel({from: value})} width="100%" />
          <Selector label="To" options={options.filter(option => option.value !== parcel.from)} value={parcel.to} onChange={value => onParcel({to: value})} width="100%" />
        </div>
        {DIALS.map(dial => (
          <div key={dial.id} {...stylex.props(s.dial)}>
            <div {...stylex.props(s.dialHead)}>
              <span>{dial.label}</span>
              <span {...stylex.props(s.strong)}>
                {parcel[dial.id]} {dial.unit}
              </span>
            </div>
            <Slider label={dial.label} isLabelHidden valueDisplay="none" min={dial.min} max={dial.max} value={parcel[dial.id]} onChange={(value: number) => onParcel({[dial.id]: value})} formatValue={value => \`\${value} \${dial.unit}\`} />
          </div>
        ))}
      </div>
      <div {...stylex.props(s.side, s.sideMid)}>
        <div {...stylex.props(s.sideTop)}>
          <h2 {...stylex.props(s.sideTitle)}>You send</h2>
          <SegmentedControl label="Language" value={lang} onChange={value => setLang(value as Lang)}>
            {(Object.keys(LANGS) as Lang[]).map(id => (
              <SegmentedControlItem key={id} value={id} label={LANGS[id].label} />
            ))}
          </SegmentedControl>
        </div>
        <CodeBlock code={codeFor(lang, parcel)} language={LANGS[lang].language} hasLanguageLabel={false} hasCopyButton isWrapped width="100%" />
        <p {...stylex.props(s.quiet, s.small, s.codeNote)}>Half of these answer within 91 ms. Carriers that take longer than two seconds are left out, and we say so.</p>
      </div>
      <div {...stylex.props(s.side, s.sideEnd)}>
        <div {...stylex.props(s.sideTop)}>
          <h2 {...stylex.props(s.sideTitle)}>You get back</h2>
          <SegmentedControl label="Sort prices" value={order} onChange={value => setOrder(value as 'price' | 'days')}>
            <SegmentedControlItem value="price" label="Cheapest" />
            <SegmentedControlItem value="days" label="Fastest" />
          </SegmentedControl>
        </div>
        <div role="radiogroup" aria-label="Prices">
          {sorted.map(rate => {
            const isOn = rate.id === picked;
            return (
              <button key={rate.id} type="button" role="radio" aria-checked={isOn} onClick={() => onPick(rate.id)} {...stylex.props(s.rate)}>
                <span aria-hidden {...stylex.props(s.radio, isOn && s.radioOn)} />
                <span>
                  <span {...stylex.props(s.strong)}>{rate.carrier}</span> {rate.service}
                </span>
                <span {...stylex.props(s.quiet)}>{daysText(rate.days)}</span>
                <span {...stylex.props(s.price)}>{usd(rate.price)}</span>
              </button>
            );
          })}
        </div>
        <div {...stylex.props(s.quiet, s.small)}>{usd(spread)} between the cheapest and the dearest</div>
      </div>
    </div>
  );
}

function Calls() {
  const [open, setOpen] = useState('labels');
  const call = CALLS.find(item => item.id === open) ?? CALLS[0];
  return (
    <div {...stylex.props(s.calls)}>
      <div>
        {CALLS.map(item => {
          const isOpen = item.id === open;
          return (
            <button key={item.id} type="button" aria-pressed={isOpen} onClick={() => setOpen(item.id)} {...stylex.props(s.call, isOpen && s.callOn)}>
              <span {...stylex.props(s.callJob)}>{item.job}</span>
              <span {...stylex.props(s.callPath)}>{item.path}</span>
              <span {...stylex.props(s.callNote)}>{item.note}</span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" {...stylex.props(s.answer)}>
        <CodeBlock key={call.id} code={call.code} language="json" title={\`POST \${call.path}\`} hasCopyButton isWrapped width="100%" />
        <span {...stylex.props(s.quiet, s.small)}>Half of these answer within {call.ms} ms.</span>
      </div>
    </div>
  );
}

const LOG_MIN = 3;
const LOG_MAX = 7;

function CallPrice() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1248);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [power, setPower] = useState(5.3);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  const raw = 10 ** power;
  const size = 10 ** Math.floor(power - 1);
  const calls = Math.round(raw / size) * size;
  const bill = billFor(calls);
  const h = isPhone ? 190 : 240;
  const x = (value: number) => ((Math.log10(value) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * width;
  const y = (each: number) => h - 26 - (each / 0.012) * (h - 60);
  const here = x(calls);
  return (
    <div>
      <div {...stylex.props(s.volume)}>
        <div>
          <div aria-live="polite" {...stylex.props(s.big)}>
            \${Math.round(bill).toLocaleString('en-US')}
          </div>
          <div {...stylex.props(s.quiet)}>a month for {shortCount(calls)} calls</div>
        </div>
        <div>
          <div {...stylex.props(s.price)}>{calls <= 1000 ? 'Free' : \`\${((bill / calls) * 100).toFixed(2)}¢\`}</div>
          <div {...stylex.props(s.quiet)}>for each call</div>
        </div>
      </div>
      <div ref={ref}>
        <svg viewBox={\`0 0 \${width} \${h}\`} role="img" aria-label="Price of each call falls as you make more" {...stylex.props(s.chart)}>
          {STEPS.slice(1).map((step, i) => {
            const from = x(STEPS[i].upTo);
            const to = x(step.upTo);
            const filled = Math.max(0, Math.min(to, here) - from);
            return (
              <g key={step.upTo}>
                <rect x={from} y={y(step.each)} width={to - from - 3} height={h - 26 - y(step.each)} fill="var(--color-accent)" opacity={0.16} />
                {filled > 0 && <rect x={from} y={y(step.each)} width={Math.min(filled, to - from - 3)} height={h - 26 - y(step.each)} fill="var(--color-accent)" />}
                <text x={from} y={y(step.each) - 10} fill="var(--color-text-primary)" fontSize={16} fontWeight={650}>
                  {(step.each * 100).toFixed(1)}¢
                </text>
                <text x={from} y={h - 4} {...stylex.props(s.axis)}>
                  {isPhone ? ['1K', '50K', '500K'][i] : \`From \${STEPS[i].upTo.toLocaleString('en-US')}\`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <Slider label="Calls each month" isLabelHidden valueDisplay="none" min={LOG_MIN} max={LOG_MAX} step={0.05} value={power} onChange={setPower} formatValue={value => \`\${shortCount(Math.round(10 ** value))} calls\`} />
    </div>
  );
}

function Uptime() {
  const [open, setOpen] = useState(72);
  return (
    <div>
      <div role="group" aria-label="Last ninety days" {...stylex.props(s.strip)}>
        {Array.from({length: DAYS}, (_, i) => {
          const isLate = i < 45;
          if (BAD_DAYS[i]) return <button key={i} type="button" aria-pressed={open === i} aria-label={BAD_DAYS[i].split(':')[0]} onClick={() => setOpen(i)} {...stylex.props(s.day, s.dayBad, open === i && s.dayOn, isLate && s.dayLate)} />;
          return <span key={i} {...stylex.props(s.day, isLate && s.dayLate)} />;
        })}
      </div>
      <div {...stylex.props(s.stripFoot)}>
        <span>Older</span>
        <span>Today</span>
      </div>
      <p role="status" {...stylex.props(s.sub, s.story)}>
        {BAD_DAYS[open]}
      </p>
    </div>
  );
}

// ============= PAGE =============

export default function ApiPlatformLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [parcel, setParcel] = useState<Parcel>({from: '97205', to: '11201', length: 14, width: 10, height: 6, weight: 4});
  const [picked, setPicked] = useState('np');
  const [hasKey, setHasKey] = useState(false);
  const topRef = useRef<HTMLElement>(null);
  const callsRef = useRef<HTMLElement>(null);
  const priceRef = useRef<HTMLElement>(null);
  const upRef = useRef<HTMLElement>(null);
  const rates = ratesFor(parcel);
  const rate = rates.find(item => item.id === picked) ?? rates[0];
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Calls', onClick: () => go(callsRef)},
    {label: 'Price', onClick: () => go(priceRef)},
    {label: 'Uptime', onClick: () => go(upRef)},
  ];
  const showKey = () => {
    setHasKey(true);
    go(topRef);
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div style={{'--color-accent': '#FFFFFF', '--color-on-accent': '#1A2BB0', '--color-text-primary': '#FFFFFF'} as CSSProperties} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <ParcelrateMark />
                Parcelrate
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Get a key" onClick={showKey} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={topRef} {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div>
                    <h1 {...stylex.props(s.headline)}>What will it cost to ship this?</h1>
                    <p {...stylex.props(s.lede)}>One call asks every carrier you use and brings back the prices. Change the box and watch the answer change.</p>
                    <TestKey isShown={hasKey} onShow={() => setHasKey(true)} />
                  </div>
                  <BoxDrawing parcel={parcel} rate={rate} view={isPhone ? {w: 358, h: 300} : {w: 620, h: 430}} />
                </div>
              </section>
              <section aria-label="Try the rates call" {...stylex.props(s.wrap)}>
                <Desk parcel={parcel} onParcel={patch => setParcel(now => ({...now, ...patch}))} rates={rates} picked={picked} onPick={setPicked} />
              </section>

              <section ref={callsRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Four calls cover the whole trip</h2>
                <Calls />
              </section>

              <section ref={priceRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>The more you ship, the less a call costs</h2>
                <p {...stylex.props(s.sub)}>Your first 1,000 calls each month are free. You pay carriers their own price for labels, with nothing added.</p>
                <CallPrice />
              </section>

              <section ref={upRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Two bad days out of ninety</h2>
                <p {...stylex.props(s.sub)}>Up 99.99% of the time, and we show you the rest. Press a brown bar to read what happened.</p>
                <Uptime />
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <svg aria-hidden {...stylex.props(s.tape)}>
                <defs>
                  <pattern id="pr-tape" width="250" height="96" patternUnits="userSpaceOnUse">
                    <rect width="250" height="96" fill="var(--pr-tape)" />
                    <text x="16" y="58" {...stylex.props(s.tapeText)}>
                      Parcelrate
                    </text>
                    <polygon points="190,48 206,39 222,48 206,57" fill="#2238D6" />
                    <polygon points="190,50 205,58.5 205,72 190,63.5" fill="#2238D6" opacity="0.8" />
                    <polygon points="222,50 207,58.5 207,72 222,63.5" fill="#2238D6" opacity="0.55" />
                  </pattern>
                </defs>
                <rect width="100%" height="96" fill="url(#pr-tape)" />
              </svg>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <p {...stylex.props(s.footLead)}>Send your first box in about ten minutes</p>
                <div>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['Docs', 'Libraries', 'Carriers', 'Security', 'Terms'].map(link => (
                      <a key={link} href="#api-platform-landing" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                  <div {...stylex.props(s.status)}>
                    <StatusDot variant="success" label="Status" /> All calls are working
                  </div>
                </div>
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};