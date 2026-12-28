var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Press & Media Kit — the press page for Relay, a company in Denver that makes
 * robots which carry boxes across warehouses.
 *
 * Frame: LayoutHeader (mark, links, contact) | LayoutContent, one scrolling
 * page: the logo proof, the proof desk joined to it, the robot, words and
 * facts, colors, people, contact.
 *
 * The hero is a proofing table. The whole top of the page is the background
 * you are about to print on, and the logo sits on it at the size you set. A
 * pairing that would not hold up says so and offers the one that would. Every
 * download is a real file made in the page, and every copy button copies.
 *
 * Responsive contract:
 * - >=1040px: the desk is one row of controls, words sit beside facts.
 * - 641-1039px: the desk is two rows, people are two by two.
 * - <=640px: everything stacks, the logo is capped to the width, links move to
 *   a menu.
 *
 * Container policy: the desk is the only card. Facts are rows, pictures are
 * full-size.
 *
 * Fixture policy: the logo, robot, and portraits are inline SVG with literal
 * brand colors, because they are files people take away. No network, clocks,
 * or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, CopyIcon, DownloadIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

const ORANGE = '#FF5A1F';
const GRAPHITE = '#1D2023';
const WHITE = '#FFFFFF';

type Shape = 'full' | 'word' | 'symbol';
type Ink = 'graphite' | 'white' | 'orange';
type Ground = 'orange' | 'white' | 'graphite' | 'photo';

const INKS: Record<Ink, {label: string; hex: string}> = {
  graphite: {label: 'Graphite', hex: GRAPHITE},
  white: {label: 'White', hex: WHITE},
  orange: {label: 'Orange', hex: ORANGE},
};
const GROUNDS: Record<Ground, {label: string; hex: string; text: string; best: Ink; bad: Partial<Record<Ink, string>>}> = {
  orange: {label: 'Orange', hex: ORANGE, text: GRAPHITE, best: 'graphite', bad: {orange: 'Orange on orange disappears'}},
  white: {label: 'White', hex: WHITE, text: GRAPHITE, best: 'graphite', bad: {white: 'White on white disappears'}},
  graphite: {label: 'Graphite', hex: GRAPHITE, text: WHITE, best: 'white', bad: {graphite: 'Graphite on graphite disappears'}},
  photo: {label: 'A photo', hex: '#4A5157', text: WHITE, best: 'white', bad: {graphite: 'Too dark for a photo', orange: 'Orange fights with a photo'}},
};

const SYMBOL_D = 'M20 100 V34 C20 19 30 10 44 10 H50 C66 10 77 21 77 36 C77 51 66 62 50 62 H44 L78 100';
const WORD_D = 'M10 100 V42 M10 74 C10 54 20 42 37 42 M62 71 H120 A29 29 0 1 0 108 94 M152 10 V100 M242 42 V100 M242 71 A29 29 0 1 0 184 71 A29 29 0 1 0 242 71 M275 42 L301 97 M327 42 L291 122';
const SHAPES: Record<Shape, {label: string; box: [number, number, number, number]; paths: {d: string; x: number}[]; least: number}> = {
  full: {label: 'Both', box: [10, 0, 447, 134], paths: [{d: SYMBOL_D, x: 0}, {d: WORD_D, x: 120}], least: 24},
  word: {label: 'Word', box: [0, 0, 337, 134], paths: [{d: WORD_D, x: 0}], least: 24},
  symbol: {label: 'Symbol', box: [10, 0, 80, 110], paths: [{d: SYMBOL_D, x: 0}], least: 12},
};

function logoMarkup(shape: Shape, ink: Ink): string {
  const {box, paths} = SHAPES[shape];
  return \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="\${box.join(' ')}" fill="none" stroke="\${INKS[ink].hex}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round">\${paths.map(({d, x}) => \`<path transform="translate(\${x} 0)" d="\${d}"/>\`).join('')}</svg>\`;
}

const ABOUT: Record<string, string> = {
  '25': 'Relay makes robots that carry boxes across warehouses, so people do not have to. It was founded in Denver in 2019 and employs 312 people.',
  '50': 'Relay makes robots that carry boxes across warehouses, so people do not have to. Its robot, Courier, works beside people without fences or tape on the floor. 1,940 Couriers run in 61 buildings in the United States and Canada. Relay was founded in Denver in 2019 and employs 312 people.',
  '100': 'Relay makes robots that carry boxes across warehouses, so people do not have to. A person picking orders by hand can walk twelve miles in a shift. Relay’s robot, Courier, takes the walking and leaves them the picking. It works beside people without fences or tape on the floor, and a new building is usually running in nine days. 1,940 Couriers run in 61 buildings in the United States and Canada, and have carried more than 88 million boxes. Relay was founded in Denver in 2019 by Mara Voss and Theo Lindqvist, employs 312 people, and has raised $94 million.',
};

const FACTS = [
  {value: '1,940', label: 'Couriers at work', line: 'Relay has 1,940 Courier robots at work.'},
  {value: '61', label: 'buildings, in two countries', line: 'Relay robots run in 61 buildings in the United States and Canada.'},
  {value: '88 million', label: 'boxes carried', line: 'Relay robots have carried more than 88 million boxes.'},
  {value: '312', label: 'people, most of them in Denver', line: 'Relay employs 312 people, most of them in Denver.'},
  {value: '$94 million', label: 'raised since 2019', line: 'Relay has raised $94 million since 2019.'},
];

const COLORS = [
  {name: 'Relay Orange', hex: ORANGE, cmyk: '0 78 96 0', share: 5, text: GRAPHITE},
  {name: 'Graphite', hex: GRAPHITE, cmyk: '70 62 58 72', share: 4, text: WHITE},
  {name: 'Concrete', hex: '#B9BFC2', cmyk: '28 19 19 0', share: 3, text: GRAPHITE},
  {name: 'Floor Tape', hex: '#FFD23F', cmyk: '0 17 84 0', share: 2, text: GRAPHITE},
  {name: 'White', hex: WHITE, cmyk: '0 0 0 0', share: 2, text: GRAPHITE},
];
type Format = 'hex' | 'rgb' | 'cmyk';
function colorText(color: (typeof COLORS)[number], format: Format): string {
  if (format === 'hex') return color.hex;
  if (format === 'cmyk') return color.cmyk;
  return [1, 3, 5].map(i => parseInt(color.hex.slice(i, i + 2), 16)).join(' ');
}

type View = 'work' | 'side' | 'front' | 'top';
const VIEWS: Record<View, {label: string; caption: string}> = {
  work: {label: 'At work', caption: 'Courier crossing an aisle in Reno, Nevada.'},
  side: {label: 'Side', caption: 'Courier from the side. 41 inches long, 53 inches tall.'},
  front: {label: 'Front', caption: 'Courier from the front. 24 inches wide, so two can pass in an aisle.'},
  top: {label: 'Above', caption: 'Courier from above, carrying two totes.'},
};

const PEOPLE = [
  {id: 'mara', name: 'Mara Voss', job: 'Founder and chief executive', bio: 'Mara picked orders in her family’s bicycle warehouse from the age of fifteen. She studied mechanical engineering in Boulder, spent six years on elevator brakes, and started Relay in 2019 after watching her father’s knees give out.', quote: 'Nobody should walk twelve miles to pack a box of socks.'},
  {id: 'theo', name: 'Theo Lindqvist', job: 'Founder and head of engineering', bio: 'Theo built the first Courier out of a wheelchair motor and a filing cabinet. Before Relay he worked on harbor cranes in Gothenburg. He holds eleven patents and maintains the cabinet, which still runs.', quote: 'A good robot is one people stop noticing by Thursday.'},
  {id: 'priya', name: 'Priya Raghavan', job: 'Head of operations', bio: 'Priya brings new buildings online. She has opened 58 of the 61, and cut the time it takes from seven weeks to nine days. She ran night shifts at a grocery distributor for eight years before that.', quote: 'We ask the night shift first. They know where the floor is bad.'},
  {id: 'sam', name: 'Sam Oduya', job: 'Head of safety', bio: 'Sam decides when a robot is ready and can stop any launch without asking anyone. He spent fourteen years investigating forklift accidents for the state of Colorado.', quote: 'My job is to say no, and then explain it well.'},
];

const PRESS = {name: 'Nadia Reyes', email: 'press@relay.example', phone: '+1 303 555 0142'};

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#BF3500, #FF7A45)',
  '--color-text-accent': 'light-dark(#B53300, #FF8B5C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2A0C00)',
  '--color-accent-muted': 'light-dark(rgba(191, 53, 0, 0.1), rgba(255, 122, 69, 0.16))',
  '--color-background-body': 'light-dark(#F6F7F7, #121415)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1F2326)',
  '--color-background-card': 'light-dark(#FFFFFF, #1F2326)',
  '--color-text-secondary': 'light-dark(#565E63, #A9B1B6)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 1039px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  bar: {backgroundColor: 'var(--rl-ground)', color: 'var(--rl-text)', transitionProperty: 'background-color', transitionDuration: {default: '220ms', [STILL]: '0ms'}},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, minHeight: 36, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- proof ----
  proof: {position: 'relative', display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr)', height: {default: 620, [PHONE]: 470}, overflow: 'hidden', backgroundColor: 'var(--rl-ground)', color: 'var(--rl-text)', transitionProperty: 'background-color', transitionDuration: {default: '220ms', [STILL]: '0ms'}},
  photo: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  proofTop: {position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 40, rowGap: 8, width: '100%', boxSizing: 'border-box', paddingBlockStart: {default: 24, [PHONE]: 10}},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 44, [PHONE]: 34}, lineHeight: {default: '48px', [PHONE]: '37px'}, fontWeight: 720, letterSpacing: '-0.048em', textWrap: 'balance'},
  proofNote: {fontSize: 17, fontVariantNumeric: 'tabular-nums'},
  table: {position: 'relative', display: 'grid', placeItems: 'center', minHeight: 0, paddingBlockEnd: {default: 84, [PHONE]: 60}},
  logoBox: {position: 'relative', display: 'grid'},
  logo: {display: 'block', overflow: 'visible', transitionProperty: 'height', transitionDuration: {default: '120ms', [STILL]: '0ms'}},
  guide: {position: 'absolute', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'currentColor', pointerEvents: 'none'},
  guideText: {position: 'absolute', insetInlineStart: 0, insetBlockEnd: -30, fontSize: 15, whiteSpace: 'nowrap'},

  // ---- desk ----
  desk: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'auto auto auto minmax(150px, 1fr) auto', [STACK]: 'repeat(3, minmax(0, auto))', [PHONE]: 'auto minmax(0, 1fr)'}, alignItems: 'end', columnGap: 32, rowGap: 20, marginBlockStart: {default: -60, [PHONE]: -44}, padding: {default: 24, [PHONE]: 18}, borderRadius: 16, backgroundColor: 'var(--color-background-card)', color: 'var(--color-text-primary)', boxShadow: 'var(--shadow-high)'},
  tool: {display: 'grid', gap: 8, alignContent: 'start'},
  toolWide: {gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  toolName: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 15, lineHeight: '20px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  chips: {display: 'flex', gap: 8},
  chip: {width: 36, height: 36, padding: 0, borderRadius: '50%', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', cursor: 'pointer', overflow: 'hidden', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 2},
  chipOn: {outlineWidth: {default: 2.5, ':focus-visible': 3}},
  saveRow: {display: 'flex', gap: 8},
  sizeRow: {display: 'flex', alignItems: 'center', minHeight: 36},
  verdict: {gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20, rowGap: 10, paddingBlockStart: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', minHeight: 32},
  verdictText: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6, minHeight: 32},
  verdictBad: {fontWeight: 640, color: 'var(--color-text-error)'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 120, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '56px', [PHONE]: '40px'}, fontWeight: 730, letterSpacing: '-0.052em', textWrap: 'balance', maxWidth: 940},
  headRow: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginBlockEnd: 32},
  quiet: {color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 660},

  // ---- robot ----
  shot: {display: 'block', width: '100%', height: 'auto', aspectRatio: {default: '1248 / 600', [PHONE]: '4 / 3'}, borderRadius: 16},
  shotFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBlockStart: 14},
  shotText: {fontSize: 17},

  // ---- words ----
  words: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.2fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 88, rowGap: 56, alignItems: 'start'},
  about: {margin: 0, color: 'inherit', fontSize: {default: 24, [PHONE]: 19}, lineHeight: {default: '36px', [PHONE]: '29px'}, letterSpacing: '-0.015em', textWrap: 'pretty', minHeight: {default: 360, [STACK]: 0}},
  aboutHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockEnd: 20},
  fact: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  factValue: {fontSize: {default: 34, [PHONE]: 30}, lineHeight: '38px', fontWeight: 710, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},

  // ---- colors ----
  colors: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, height: {default: 320, [PHONE]: 'auto'}, borderRadius: 16, overflow: 'hidden', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  color: {position: 'relative', display: 'grid', alignContent: 'end', minWidth: 0, minHeight: {default: 0, [PHONE]: 88}, padding: {default: 20, [PHONE]: 16}, borderWidth: 0, font: 'inherit', textAlign: 'start', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: -8},
  colorName: {fontSize: 18, fontWeight: 660, letterSpacing: '-0.02em'},
  colorCode: {fontFamily: 'var(--font-family-code)', fontSize: 15},

  // ---- people ----
  faces: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: {default: 16, [PHONE]: 12}},
  faceButton: {display: 'block', padding: 0, borderWidth: 0, borderRadius: 14, backgroundColor: 'transparent', overflow: 'hidden', cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 4}, outlineStyle: 'solid', outlineColor: 'var(--color-text-primary)', outlineOffset: 3},
  faceOn: {outlineWidth: 4, outlineColor: {default: 'var(--color-accent)', ':focus-visible': 'var(--color-text-primary)'}},
  face: {display: 'block', width: '100%', height: 'auto'},
  bio: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1.4fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 20, marginBlockStart: 32, minHeight: {default: 210, [PHONE]: 0}, alignItems: 'start'},
  bioName: {margin: 0, color: 'inherit', fontSize: {default: 36, [PHONE]: 30}, lineHeight: 1.1, fontWeight: 710, letterSpacing: '-0.045em'},
  bioText: {margin: 0, color: 'inherit', fontSize: 18, lineHeight: '28px', textWrap: 'pretty'},
  bioQuote: {margin: 0, marginBlockStart: 14, color: 'inherit', fontSize: 18, lineHeight: '28px', fontWeight: 640},
  bioTools: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 18},

  // ---- contact ----
  contact: {marginBlockStart: {default: 120, [PHONE]: 76}, backgroundColor: ORANGE, color: GRAPHITE, colorScheme: 'light', paddingBlock: {default: 72, [PHONE]: 48}},
  mail: {display: 'block', margin: 0, marginInlineStart: -4, padding: 0, paddingInline: 4, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: 104, [STACK]: 68, [PHONE]: 35}, lineHeight: 1.08, fontWeight: 740, letterSpacing: '-0.062em', textAlign: 'start', cursor: 'pointer', whiteSpace: 'nowrap', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'currentColor'},
  contactLead: {margin: 0, color: 'inherit', fontSize: {default: 22, [PHONE]: 19}, lineHeight: {default: '32px', [PHONE]: '27px'}, maxWidth: 560, textWrap: 'pretty', marginBlockEnd: 16},
  contactFoot: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 12, marginBlockStart: {default: 44, [PHONE]: 28}},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 22},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
});

// ============= FILES =============

function save(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const saveSvg = (name: string, markup: string) => save(\`\${name}.svg\`, new Blob([markup], {type: 'image/svg+xml'}));

/** Draws the logo at 2,000 px wide on nothing. */
function savePng(name: string, shape: Shape, ink: Ink) {
  const [, , w, h] = SHAPES[shape].box;
  const width = shape === 'symbol' ? 1000 : 2000;
  const picture = new Image();
  picture.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((width * h) / w);
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => blob && save(\`\${name}.png\`, blob));
  };
  picture.src = \`data:image/svg+xml;utf8,\${encodeURIComponent(logoMarkup(shape, ink).replace('<svg ', \`<svg width="\${width}" height="\${Math.round((width * h) / w)}" \`))}\`;
}

/** One clipboard, so only one thing is ever "Copied". */
function useCopy(): [string, (id: string, text: string) => void] {
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(''), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return [
    copied,
    (id, text) => {
      void navigator.clipboard?.writeText(text).catch(() => {});
      setCopied(id);
    },
  ];
}

// ============= PICTURES =============

function Logo({shape, color, height}: {shape: Shape; color: string; height: number}) {
  const {box, paths} = SHAPES[shape];
  return (
    <svg viewBox={box.join(' ')} height={height} width={(height * box[2]) / box[3]} fill="none" stroke={color} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Relay" {...stylex.props(s.logo)}>
      {paths.map(({d, x}) => (
        <path key={x} d={d} transform={\`translate(\${x} 0)\`} />
      ))}
    </svg>
  );
}

function Tote({x, y, w, h, color, edge}: {x: number; y: number; w: number; h: number; color: string; edge: string}) {
  return (
    <g>
      <path d={\`M\${x} \${y} H\${x + w} L\${x + w - 8} \${y + h} H\${x + 8} Z\`} fill={color} />
      <rect x={x - 5} y={y - 4} width={w + 10} height={15} rx={4} fill={edge} />
      <rect x={x + w / 2 - 25} y={y + 26} width={50} height={14} rx={7} fill={edge} />
      <path d={\`M\${x + 22} \${y + 20} L\${x + 26} \${y + h - 8} M\${x + w - 22} \${y + 20} L\${x + w - 26} \${y + h - 8}\`} stroke={edge} strokeWidth={4} />
    </g>
  );
}

/** The side view. Wheels sit on y = 0. */
function CourierSide() {
  return (
    <g>
      <ellipse cx="0" cy="2" rx="205" ry="11" fill="#000000" opacity="0.22" />
      <rect x="-172" y="-392" width="26" height="320" rx="8" fill="#3A4045" />
      <rect x="-158" y="-392" width="12" height="320" rx="6" fill="#2A2F33" />
      <rect x="-184" y="-438" width="74" height="100" rx="16" fill="#1D2023" />
      <rect x="-122" y="-426" width="12" height="76" rx="6" fill="#7DE3FF" />
      <Tote x={-120} y={-222} w={270} h={92} color="#B9BFC2" edge="#949CA1" />
      <Tote x={-120} y={-322} w={270} h={92} color="#FFD23F" edge="#D9A90F" />
      <path d="M-196 -122 H172 C190 -122 198 -110 198 -94 V-46 C198 -32 190 -24 176 -24 H-180 C-194 -24 -200 -32 -200 -46 V-104 C-200 -114 -198 -122 -196 -122 Z" fill="#FF5A1F" />
      <path d="M-200 -66 H198 V-46 C198 -32 190 -24 176 -24 H-180 C-194 -24 -200 -32 -200 -46 Z" fill="#1D2023" />
      <rect x="-190" y="-134" width="366" height="15" rx="5" fill="#3A4045" />
      <rect x="150" y="-92" width="48" height="11" rx="5" fill="#1D2023" />
      <circle cx="184" cy="-86" r="4" fill="#7DE3FF" />
      <g transform="translate(-71 -115) scale(0.4)" fill="none" stroke="#1D2023" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round">
        <path d={WORD_D} />
      </g>
      {[-118, 116].map(x => (
        <g key={x}>
          <circle cx={x} cy="-34" r="34" fill="#0E1011" />
          <circle cx={x} cy="-34" r="17" fill="#B9BFC2" />
          <circle cx={x} cy="-34" r="6" fill="#1D2023" />
        </g>
      ))}
    </g>
  );
}

function CourierFront() {
  return (
    <g>
      <ellipse cx="0" cy="2" rx="130" ry="10" fill="#000000" opacity="0.22" />
      <rect x="-13" y="-392" width="26" height="300" fill="#2A2F33" />
      <rect x="-70" y="-444" width="140" height="106" rx="18" fill="#1D2023" />
      <rect x="-58" y="-432" width="116" height="82" rx="9" fill="#0B3340" />
      <circle cx="-24" cy="-392" r="10" fill="#7DE3FF" />
      <circle cx="24" cy="-392" r="10" fill="#7DE3FF" />
      <Tote x={-92} y={-322} w={184} h={92} color="#FFD23F" edge="#D9A90F" />
      <Tote x={-92} y={-222} w={184} h={92} color="#B9BFC2" edge="#949CA1" />
      <rect x="-122" y="-124" width="244" height="100" rx="24" fill="#FF5A1F" />
      <path d="M-122 -66 H122 V-48 C122 -34 112 -24 98 -24 H-98 C-112 -24 -122 -34 -122 -48 Z" fill="#1D2023" />
      <rect x="-112" y="-134" width="224" height="15" rx="5" fill="#3A4045" />
      <rect x="-84" y="-96" width="168" height="13" rx="6" fill="#1D2023" />
      <rect x="-104" y="-54" width="42" height="12" rx="6" fill="#FFF3CC" />
      <rect x="62" y="-54" width="42" height="12" rx="6" fill="#FFF3CC" />
      <rect x="-116" y="-30" width="28" height="30" rx="7" fill="#0E1011" />
      <rect x="88" y="-30" width="28" height="30" rx="7" fill="#0E1011" />
    </g>
  );
}

function CourierTop() {
  return (
    <g>
      <rect x="-196" y="-112" width="404" height="244" rx="40" fill="#000000" opacity="0.2" />
      {[-118, 116].map(x => (
        <g key={x} fill="#0E1011">
          <rect x={x - 34} y="-128" width="68" height="22" rx="8" />
          <rect x={x - 34} y="106" width="68" height="22" rx="8" />
        </g>
      ))}
      <rect x="-200" y="-120" width="400" height="240" rx="40" fill="#FF5A1F" />
      <rect x="-176" y="-100" width="346" height="200" rx="18" fill="#3A4045" />
      <rect x="-128" y="-88" width="280" height="176" rx="12" fill="#D9A90F" />
      <rect x="-114" y="-74" width="252" height="148" rx="7" fill="#FFD23F" />
      <rect x="-98" y="-58" width="70" height="116" rx="4" fill="#D8A671" />
      <path d="M-98 0 H-28" stroke="#F0D3AE" strokeWidth="13" />
      <rect x="-18" y="-58" width="142" height="52" rx="4" fill="#C08A53" />
      <path d="M52 -58 V-6" stroke="#E6C08F" strokeWidth="13" />
      <rect x="-18" y="6" width="64" height="52" rx="4" fill="#E9EDEE" />
      <rect x="56" y="6" width="68" height="52" rx="4" fill="#D8A671" />
      <rect x="-172" y="-54" width="34" height="108" rx="13" fill="#1D2023" />
      <rect x="-146" y="-42" width="8" height="84" rx="4" fill="#7DE3FF" />
      <path d="M182 -46 C194 -16 194 16 182 46" fill="none" stroke="#1D2023" strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

function Shelves({x, scale = 1, shade}: {x: number; scale?: number; shade: string}) {
  const boxes = ['#D8A671', '#C08A53', '#B9BFC2', '#D8A671', '#E9EDEE', '#C08A53'];
  return (
    <g transform={\`translate(\${x} 508) scale(\${scale})\`}>
      {[-120, -250, -380, -510].map((y, row) => (
        <g key={y}>
          {[0, 1, 2, 3].map(i => {
            const h = 46 + ((i * 17 + row * 23) % 40);
            const w = 58 + ((i * 11 + row * 7) % 14);
            return <rect key={i} x={12 + i * 76} y={y - h} width={w} height={h} rx={3} fill={boxes[(i + row * 2) % boxes.length]} />;
          })}
          <rect x={0} y={y} width={322} height={13} fill={shade} />
        </g>
      ))}
      <rect x={-6} y={-600} width={14} height={600} fill={shade} />
      <rect x={314} y={-600} width={14} height={600} fill={shade} />
    </g>
  );
}

function RobotShot({view, svgRef, isPhone}: {view: View; svgRef: RefObject<SVGSVGElement | null>; isPhone: boolean}) {
  const ground = view === 'work' ? '#D5DADC' : view === 'side' ? '#B9BFC2' : view === 'front' ? '#E9EDEE' : '#8B9499';
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={isPhone ? '274 60 700 525' : '0 0 1248 600'} role="img" aria-label={VIEWS[view].caption} {...stylex.props(s.shot)}>
      <rect width="1248" height="600" fill={ground} />
      {view === 'work' && (
        <>
          <rect width="1248" height="600" fill="#C6CDD0" />
          <rect y="430" width="1248" height="170" fill="#9BA4A9" />
          <g opacity="0.55">
            <Shelves x={470} scale={0.72} shade="#6C767C" />
            <Shelves x={720} scale={0.72} shade="#6C767C" />
          </g>
          <Shelves x={-40} shade="#2E5C86" />
          <Shelves x={968} shade="#2E5C86" />
          <rect y="508" width="1248" height="92" fill="#879197" />
          <path d="M0 552 H1248" stroke="#FFD23F" strokeWidth="11" />
          <g transform="translate(610 542) scale(0.86)">
            <CourierSide />
          </g>
          {/* A picker, for scale. */}
          <g transform="translate(862 548)">
            <ellipse cx="0" cy="2" rx="62" ry="8" fill="#000000" opacity="0.2" />
            <path d="M-24 0 L-14 -168 H22 L30 0 H8 L4 -120 L-4 0 Z" fill="#26333D" />
            <path d="M-30 -160 C-34 -250 -24 -296 2 -298 C32 -298 38 -252 32 -160 Z" fill="#FF5A1F" />
            <path d="M-28 -240 H34 M-28 -206 H34" stroke="#FFF3CC" strokeWidth="9" />
            <path d="M18 -272 C44 -250 40 -214 -10 -206" fill="none" stroke="#D64A15" strokeWidth="21" strokeLinecap="round" />
            <path d="M-12 -206 L-30 -210" stroke="#8A5637" strokeWidth="17" strokeLinecap="round" />
            <rect x="-90" y="-248" width="62" height="54" rx="3" fill="#D8A671" />
            <path d="M-90 -221 H-28" stroke="#F0D3AE" strokeWidth="9" />
            <circle cx="2" cy="-330" r="27" fill="#8A5637" />
            <path d="M-24 -332 C-28 -366 26 -374 30 -334 C32 -318 26 -308 20 -304 C22 -330 -4 -334 -24 -332 Z" fill="#1A1210" />
          </g>
        </>
      )}
      {view === 'side' && (
        <>
          <rect y="500" width="1248" height="100" fill="#A4ACB0" />
          <g transform="translate(624 522)">
            <CourierSide />
          </g>
          <g stroke="#1D2023" strokeWidth="2.5" fill="none">
            <path d="M424 560 H822 M424 550 V570 M822 550 V570 M388 84 V520 M378 84 H398 M378 520 H398" />
          </g>
          <g fill="#1D2023" fontSize="21" fontWeight="650" fontFamily="sans-serif">
            <text x="624" y="588" textAnchor="middle">
              41 in
            </text>
            <text x="372" y="310" textAnchor="end">
              53 in
            </text>
          </g>
        </>
      )}
      {view === 'front' && (
        <>
          <rect y="500" width="1248" height="100" fill="#D0D7DA" />
          <g transform="translate(624 522)">
            <CourierFront />
          </g>
        </>
      )}
      {view === 'top' && (
        <>
          <path d="M0 120 H1248 M0 480 H1248" stroke="#FFD23F" strokeWidth="16" />
          <path d="M0 300 H1248" stroke="#7DE3FF" strokeWidth="6" strokeDasharray="2 22" strokeLinecap="round" />
          <g transform="translate(624 300)">
            <path d="M210 0 L560 -150 V150 Z" fill="#7DE3FF" opacity="0.28" />
            <CourierTop />
          </g>
        </>
      )}
    </svg>
  );
}

const PORTRAITS: Record<string, ReactNode> = {
  mara: (
    <>
      <rect width="200" height="240" fill="#FF5A1F" />
      <path d="M52 78 C44 34 78 18 104 20 C142 22 156 52 148 92 C146 110 152 124 146 140 H56 C50 122 56 100 52 78 Z" fill="#E9E2D6" />
      <path d="M84 134 H118 V178 H84 Z" fill="#D9A07C" />
      <path d="M10 240 C12 190 48 170 84 166 C92 180 110 180 118 166 C154 170 188 190 190 240 Z" fill="#1D2023" />
      <path d="M66 80 C68 58 82 50 101 50 C122 50 136 60 136 82 V104 C136 130 120 148 101 148 C82 148 66 130 66 104 Z" fill="#F0BC98" />
      <path d="M62 92 C58 56 80 40 104 42 C128 44 142 60 140 90 C126 86 112 76 108 62 C100 78 82 88 62 92 Z" fill="#E9E2D6" />
      <g fill="#1D2023">
        <circle cx="86" cy="102" r="4.5" />
        <circle cx="117" cy="102" r="4.5" />
      </g>
      <path d="M90 124 C97 130 107 130 114 123" fill="none" stroke="#A3543A" strokeWidth="4.5" strokeLinecap="round" />
    </>
  ),
  theo: (
    <>
      <rect width="200" height="240" fill="#B9BFC2" />
      <path d="M82 134 H120 V180 H82 Z" fill="#D99F78" />
      <path d="M8 240 C12 188 50 172 80 166 L101 190 L122 166 C152 172 190 188 192 240 Z" fill="#2E5C86" />
      <path d="M80 166 L101 190 L122 166 L132 176 L104 214 H98 L70 176 Z" fill="#F3F5F5" />
      <path d="M64 74 C64 50 80 40 101 40 C124 40 138 52 138 76 V106 C138 134 122 156 101 156 C80 156 64 134 64 106 Z" fill="#EFB993" />
      <path d="M64 96 C64 100 70 116 84 114 C92 108 110 108 118 114 C132 116 138 100 138 96 V112 C138 142 122 164 101 164 C80 164 64 142 64 112 Z" fill="#B5682E" />
      <path d="M90 126 H112" stroke="#7E3F1C" strokeWidth="5" strokeLinecap="round" />
      <path d="M60 78 C54 40 82 24 106 26 C134 28 146 48 141 78 C134 66 126 58 118 56 C98 62 76 60 68 58 C64 64 62 70 60 78 Z" fill="#C9793A" />
      <g fill="none" stroke="#1D2023" strokeWidth="4.5">
        <rect x="71" y="80" width="26" height="20" rx="7" />
        <rect x="105" y="80" width="26" height="20" rx="7" />
        <path d="M97 88 h8" />
      </g>
    </>
  ),
  priya: (
    <>
      <rect width="200" height="240" fill="#FFD23F" />
      <circle cx="104" cy="32" r="24" fill="#1A1416" />
      <path d="M84 132 H118 V180 H84 Z" fill="#9A5F3E" />
      <path d="M10 240 C14 192 48 174 82 168 C92 182 110 182 120 168 C152 174 186 192 190 240 Z" fill="#12706A" />
      <path d="M66 78 C66 56 82 46 101 46 C122 46 136 58 136 80 V104 C136 130 120 148 101 148 C82 148 66 130 66 104 Z" fill="#B87650" />
      <path d="M60 92 C54 50 78 32 102 32 C128 32 148 50 142 92 C136 74 122 60 102 58 C82 60 66 74 60 92 Z" fill="#1A1416" />
      <g fill="#1A1416">
        <circle cx="86" cy="100" r="4.5" />
        <circle cx="117" cy="100" r="4.5" />
      </g>
      <path d="M88 121 C96 131 108 131 115 120 Z" fill="#FFFFFF" />
      <circle cx="64" cy="118" r="6" fill="#FF5A1F" />
      <circle cx="138" cy="118" r="6" fill="#FF5A1F" />
    </>
  ),
  sam: (
    <>
      <rect width="200" height="240" fill="#2E5C86" />
      <path d="M80 132 H122 V182 H80 Z" fill="#5A3522" />
      <path d="M6 240 C10 190 48 174 78 168 C90 186 112 186 124 168 C154 174 192 190 194 240 Z" fill="#FF5A1F" />
      <path d="M60 178 L70 240 M142 178 L132 240" stroke="#FFF3CC" strokeWidth="13" />
      <path d="M62 78 C62 50 80 38 101 38 C124 38 140 52 140 78 V108 C140 136 122 156 101 156 C80 156 62 136 62 108 Z" fill="#77492F" />
      <path d="M50 74 C48 36 76 18 102 18 C130 18 154 36 152 74 Z" fill="#F3F5F5" />
      <path d="M40 74 C64 64 138 64 164 74 C164 82 160 84 154 83 C132 76 72 76 50 83 C44 84 40 82 40 74 Z" fill="#D6DCDE" />
      <path d="M94 18 H110 V68 H94 Z" fill="#D6DCDE" />
      <g fill="#1A1416">
        <circle cx="85" cy="104" r="4.5" />
        <circle cx="118" cy="104" r="4.5" />
      </g>
      <path d="M88 130 C97 135 107 135 114 129" fill="none" stroke="#3A1E12" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M84 119 C92 112 110 112 118 119" fill="none" stroke="#2A1610" strokeWidth="7" strokeLinecap="round" />
    </>
  ),
};

// ============= PROOF =============

interface Proof {
  shape: Shape;
  ink: Ink;
  ground: Ground;
  size: number;
  hasGuides: boolean;
}

function ProofTable({proof, isPhone}: {proof: Proof; isPhone: boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({width: 1440, height: 460});
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([entry]) => setRoom({width: entry.contentRect.width, height: entry.contentRect.height}));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  const {box} = SHAPES[proof.shape];
  // Clear space is a fixed share of the height, on every side.
  const share = proof.hasGuides ? 0.36 : 0;
  const widest = (room.width - (isPhone ? 60 : 180)) / (box[2] / box[3] + share * 2);
  const height = Math.max(4, Math.min(proof.size, widest, (room.height - (proof.hasGuides ? 96 : 44)) / (1 + share * 2)));
  return (
    <div ref={ref} {...stylex.props(s.table)}>
      <div {...stylex.props(s.logoBox)}>
        <Logo shape={proof.shape} color={INKS[proof.ink].hex} height={height} />
        {proof.hasGuides && (
          <>
            <div style={{inset: 0}} {...stylex.props(s.guide)} />
            <div style={{inset: -height * share}} {...stylex.props(s.guide)}>
              <span {...stylex.props(s.guideText)}>Keep this much clear</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ProofDesk({proof, onChange}: {proof: Proof; onChange: (patch: Partial<Proof>) => void}) {
  const [saved, setSaved] = useState('');
  const ground = GROUNDS[proof.ground];
  const problem = ground.bad[proof.ink];
  const least = SHAPES[proof.shape].least;
  const isTiny = proof.size < least;
  const name = \`relay-\${proof.shape === 'full' ? 'logo' : proof.shape}-\${proof.ink}\`;
  return (
    <div {...stylex.props(s.desk)}>
      <div {...stylex.props(s.tool)}>
        <span {...stylex.props(s.toolName)}>Printed on</span>
        <div role="group" aria-label="Background" {...stylex.props(s.chips)}>
          {(Object.keys(GROUNDS) as Ground[]).map(id => (
            <button
              key={id}
              type="button"
              aria-label={GROUNDS[id].label}
              aria-pressed={proof.ground === id}
              title={GROUNDS[id].label}
              onClick={() => onChange({ground: id, ink: GROUNDS[id].bad[proof.ink] ? GROUNDS[id].best : proof.ink})}
              style={{background: id === 'photo' ? 'linear-gradient(160deg, #C6CDD0 0 38%, #D8A671 38% 62%, #59646B 62%)' : GROUNDS[id].hex}}
              {...stylex.props(s.chip, proof.ground === id && s.chipOn)}
            />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.tool)}>
        <span {...stylex.props(s.toolName)}>Ink</span>
        <div role="group" aria-label="Ink" {...stylex.props(s.chips)}>
          {(Object.keys(INKS) as Ink[]).map(id => (
            <button key={id} type="button" aria-label={INKS[id].label} aria-pressed={proof.ink === id} title={INKS[id].label} onClick={() => onChange({ink: id})} style={{background: INKS[id].hex}} {...stylex.props(s.chip, proof.ink === id && s.chipOn)} />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.tool, s.toolWide)}>
        <span {...stylex.props(s.toolName)}>Shape</span>
        <div {...stylex.props(s.sizeRow)}>
          <SegmentedControl label="Shape" value={proof.shape} onChange={value => onChange({shape: value as Shape})}>
            {(Object.keys(SHAPES) as Shape[]).map(id => (
              <SegmentedControlItem key={id} value={id} label={SHAPES[id].label} />
            ))}
          </SegmentedControl>
        </div>
      </div>
      <div {...stylex.props(s.tool, s.toolWide)}>
        <span {...stylex.props(s.toolName)}>
          <span>Height</span>
          <span>{proof.size} px</span>
        </span>
        <div {...stylex.props(s.sizeRow)}>
          <Slider label="Height" isLabelHidden valueDisplay="none" min={8} max={320} step={2} value={proof.size} onChange={(size: number) => onChange({size})} formatValue={value => \`\${value} pixels\`} width="100%" />
        </div>
      </div>
      <div {...stylex.props(s.saveRow, s.toolWide)}>
        <Button variant="primary" label="SVG" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} isDisabled={Boolean(problem)} onClick={() => (saveSvg(name, logoMarkup(proof.shape, proof.ink)), setSaved(\`\${name}.svg\`))} />
        <Button variant="secondary" label="PNG" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} isDisabled={Boolean(problem)} onClick={() => (savePng(name, proof.shape, proof.ink), setSaved(\`\${name}.png\`))} />
      </div>
      <div {...stylex.props(s.verdict)}>
        <div role="status" {...stylex.props(s.verdictText)}>
          {problem ? (
            <>
              <span {...stylex.props(s.verdictBad)}>{problem}.</span>
              <Button variant="secondary" size="sm" label={\`Use \${INKS[ground.best].label.toLowerCase()}\`} onClick={() => onChange({ink: ground.best})} />
            </>
          ) : isTiny ? (
            <>
              <span {...stylex.props(s.verdictBad)}>{proof.shape === 'symbol' ? \`Smaller than \${least} px and it stops reading as an R.\` : \`Under \${least} px the letters close up.\`}</span>
              {proof.shape === 'symbol' ? <Button variant="secondary" size="sm" label={\`Use \${least} px\`} onClick={() => onChange({size: least})} /> : <Button variant="secondary" size="sm" label="Use the symbol" onClick={() => onChange({shape: 'symbol', size: Math.max(12, proof.size)})} />}
            </>
          ) : (
            <span>{saved === \`\${name}.svg\` || saved === \`\${name}.png\` ? \`Saved \${saved}\` : \`\${INKS[proof.ink].label} on \${ground.label.toLowerCase()} is good to print.\`}</span>
          )}
        </div>
        <Switch label="Show clear space" value={proof.hasGuides} onChange={hasGuides => onChange({hasGuides})} />
      </div>
    </div>
  );
}

// ============= SECTIONS =============

function Robot() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [view, setView] = useState<View>('work');
  const [saved, setSaved] = useState<View | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <h2 {...stylex.props(s.h2)}>Courier, from every side</h2>
        <SegmentedControl label="View" value={view} onChange={value => setView(value as View)}>
          {(Object.keys(VIEWS) as View[]).map(id => (
            <SegmentedControlItem key={id} value={id} label={VIEWS[id].label} />
          ))}
        </SegmentedControl>
      </div>
      <RobotShot view={view} svgRef={svgRef} isPhone={isPhone} />
      <div {...stylex.props(s.shotFoot)}>
        <span {...stylex.props(s.shotText)}>{VIEWS[view].caption}</span>
        <Button
          variant="secondary"
          label={saved === view ? 'Saved' : 'Download this picture'}
          icon={<Icon icon={saved === view ? CheckIcon : DownloadIcon} size="sm" color="inherit" />}
          onClick={() => {
            if (svgRef.current) saveSvg(\`relay-courier-\${view}\`, svgRef.current.outerHTML);
            setSaved(view);
          }}
        />
      </div>
    </>
  );
}

function Words({copied, onCopy}: {copied: string; onCopy: (id: string, text: string) => void}) {
  const [length, setLength] = useState('100');
  return (
    <div {...stylex.props(s.words)}>
      <div>
        <div {...stylex.props(s.aboutHead)}>
          <SegmentedControl label="Length" value={length} onChange={setLength}>
            {Object.keys(ABOUT).map(id => (
              <SegmentedControlItem key={id} value={id} label={\`\${id} words\`} />
            ))}
          </SegmentedControl>
          <Button variant="primary" label={copied === 'about' ? 'Copied' : 'Copy'} icon={<Icon icon={copied === 'about' ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => onCopy('about', ABOUT[length])} />
        </div>
        <p {...stylex.props(s.about)}>{ABOUT[length]}</p>
      </div>
      <div>
        {FACTS.map(fact => (
          <div key={fact.value} {...stylex.props(s.fact)}>
            <div>
              <div {...stylex.props(s.factValue)}>{fact.value}</div>
              <div {...stylex.props(s.quiet)}>{fact.label}</div>
            </div>
            <Button variant="ghost" label={copied === fact.value ? 'Copied' : 'Copy as a sentence'} isIconOnly tooltip="Copy as a sentence" icon={<Icon icon={copied === fact.value ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => onCopy(fact.value, fact.line)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Colors({copied, onCopy}: {copied: string; onCopy: (id: string, text: string) => void}) {
  const [format, setFormat] = useState<Format>('hex');
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <h2 {...stylex.props(s.h2)}>Five colors, in about these amounts</h2>
        <SegmentedControl label="Color format" value={format} onChange={value => setFormat(value as Format)}>
          <SegmentedControlItem value="hex" label="Hex" />
          <SegmentedControlItem value="rgb" label="RGB" />
          <SegmentedControlItem value="cmyk" label="CMYK" />
        </SegmentedControl>
      </div>
      <div {...stylex.props(s.colors)}>
        {COLORS.map(color => (
          <button key={color.name} type="button" aria-label={\`Copy \${color.name}\`} onClick={() => onCopy(color.name, colorText(color, format))} style={{flexGrow: color.share, flexBasis: 0, background: color.hex, color: color.text}} {...stylex.props(s.color)}>
            <span {...stylex.props(s.colorName)}>{color.name}</span>
            <span {...stylex.props(s.colorCode)}>{copied === color.name ? 'Copied' : colorText(color, format)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function People({copied, onCopy}: {copied: string; onCopy: (id: string, text: string) => void}) {
  const [open, setOpen] = useState('mara');
  const facesRef = useRef<HTMLDivElement>(null);
  const person = PEOPLE.find(item => item.id === open) ?? PEOPLE[0];
  const first = person.name.split(' ')[0];
  return (
    <>
      <div {...stylex.props(s.headRow)}>
        <h2 {...stylex.props(s.h2)}>Four people who will talk to you</h2>
      </div>
      <div ref={facesRef} {...stylex.props(s.faces)}>
        {PEOPLE.map(item => (
          <button key={item.id} type="button" aria-pressed={item.id === open} aria-label={item.name} onClick={() => setOpen(item.id)} {...stylex.props(s.faceButton, item.id === open && s.faceOn)}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" aria-hidden data-face={item.id} {...stylex.props(s.face)}>
              {PORTRAITS[item.id]}
            </svg>
          </button>
        ))}
      </div>
      <div aria-live="polite" {...stylex.props(s.bio)}>
        <div>
          <h3 {...stylex.props(s.bioName)}>{person.name}</h3>
          <div {...stylex.props(s.quiet)}>{person.job}</div>
          <div {...stylex.props(s.bioTools)}>
            <Button variant="secondary" label={copied === person.id ? 'Copied' : 'Copy bio'} icon={<Icon icon={copied === person.id ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => onCopy(person.id, person.bio)} />
            <Button
              variant="secondary"
              label={\`\${first}’s portrait\`}
              icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />}
              onClick={() => {
                const art = facesRef.current?.querySelector(\`[data-face="\${person.id}"]\`);
                if (art) saveSvg(\`relay-\${person.id}\`, art.outerHTML);
              }}
            />
          </div>
        </div>
        <div>
          <p {...stylex.props(s.bioText)}>{person.bio}</p>
          <p {...stylex.props(s.bioQuote)}>“{person.quote}”</p>
        </div>
      </div>
    </>
  );
}

// ============= PAGE =============

export default function PressMediaKit() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [proof, setProof] = useState<Proof>({shape: 'full', ink: 'graphite', ground: 'orange', size: 240, hasGuides: false});
  const [copied, copy] = useCopy();
  const robotRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLElement>(null);
  const colorRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const contactRef = useRef<HTMLElement>(null);
  const ground = GROUNDS[proof.ground];

  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Robot', onClick: () => go(robotRef)},
    {label: 'Words', onClick: () => go(wordRef)},
    {label: 'Colors', onClick: () => go(colorRef)},
    {label: 'People', onClick: () => go(peopleRef)},
  ];
  const vars = {...theme, '--rl-ground': ground.hex, '--rl-text': ground.text} as CSSProperties;
  const onGround = {'--color-text-primary': ground.text, '--color-accent': ground.text, '--color-on-accent': ground.text === WHITE ? GRAPHITE : WHITE} as CSSProperties;

  return (
    <div style={vars} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.bar}>
            <div style={onGround} {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Logo shape="symbol" color={ground.text} height={26} />
                Press
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Ask Nadia" onClick={() => go(contactRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section {...stylex.props(s.proof)}>
                {proof.ground === 'photo' && (
                  <svg viewBox="0 0 1248 600" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.photo)}>
                    <rect width="1248" height="600" fill="#59646B" />
                    {[-60, 270, 600, 930].map(x => (
                      <Shelves key={x} x={x} shade="#2A3238" />
                    ))}
                    <rect y="508" width="1248" height="92" fill="#6E787E" />
                    <rect width="1248" height="600" fill="#14181B" opacity="0.62" />
                  </svg>
                )}
                <div {...stylex.props(s.wrap, s.proofTop)}>
                  <h1 {...stylex.props(s.headline)}>Relay’s logo, on whatever you are printing</h1>
                </div>
                <ProofTable proof={proof} isPhone={isPhone} />
              </section>
              <section aria-label="Logo settings" {...stylex.props(s.wrap)}>
                <ProofDesk proof={proof} onChange={patch => setProof(now => ({...now, ...patch}))} />
              </section>

              <section ref={robotRef} {...stylex.props(s.wrap, s.section)}>
                <Robot />
              </section>

              <section ref={wordRef} {...stylex.props(s.wrap, s.section)}>
                <div {...stylex.props(s.headRow)}>
                  <h2 {...stylex.props(s.h2)}>Words you can paste</h2>
                </div>
                <Words copied={copied} onCopy={copy} />
              </section>

              <section ref={colorRef} {...stylex.props(s.wrap, s.section)}>
                <Colors copied={copied} onCopy={copy} />
              </section>

              <section ref={peopleRef} {...stylex.props(s.wrap, s.section)}>
                <People copied={copied} onCopy={copy} />
              </section>
            </main>

            <footer ref={contactRef} {...stylex.props(s.contact)}>
              <div {...stylex.props(s.wrap)}>
                <p {...stylex.props(s.contactLead)}>{PRESS.name} answers within two hours on weekdays, Denver time. On deadline, call {PRESS.phone}.</p>
                <button type="button" aria-label={\`Copy \${PRESS.email}\`} onClick={() => copy('mail', PRESS.email)} {...stylex.props(s.mail)}>
                  {copied === 'mail' ? 'Copied' : PRESS.email}
                </button>
                <div {...stylex.props(s.contactFoot)}>
                  <span>Use anything here for news about Relay. No need to ask.</span>
                  <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                    {['Newsroom', 'Main site', 'Privacy'].map(link => (
                      <a key={link} href="#press-media-kit" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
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