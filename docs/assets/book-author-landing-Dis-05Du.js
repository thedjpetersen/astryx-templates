var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Book Author Landing — the launch page for "A Millimetre a Year", a book
 * about lichen and patience by Bram Oakes.
 *
 * Frame: LayoutHeader (title, links, order) | LayoutContent, one scrolling
 * page: the book, a chapter to read, a way to date the lichen on your own
 * wall, the author and her talks, the editions, footer.
 *
 * The cover is alive. The hero is a photograph of the book on a table, and
 * lichen grows across its cloth at the speed the book describes, so a slider
 * in years ages the object in front of you until it swallows the author's
 * name. Open the book and the first page is there. Title, lichen, and page are
 * laid onto the photographed cover with one perspective matrix.
 *
 * Responsive contract:
 * - >=1000px: words left, book right. The reader shows two pages.
 * - 641-999px: book under the words, two pages.
 * - <=640px: a square crop close on the book, one page at a time, links in a menu.
 *
 * Container policy: the photographs, the open pages, and the stone are objects.
 * Talks and editions are rows.
 *
 * Fixture policy: fixed text, prices, and dates, with the present held at
 * 2027. Lichen comes from a seeded generator, and the
 * photographs are bundled. No clocks or outside network.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, ArrowRightIcon, CheckIcon, MenuIcon} from 'lucide-react';

// ============= PHOTOGRAPHS =============

function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}
const BOOK_PHOTO = photo('catalog/media-book-hardcover.webp');
const AUTHOR_PHOTO = photo('catalog/media-portrait-author.webp');

type Corner = readonly [number, number];

/** The matrix that lays a flat w by h sheet onto four corners seen in a photograph. */
function layOnto(w: number, h: number, corners: readonly Corner[]): number[] {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners;
  const px = bx - cx;
  const py = by - cy;
  const qx = dx - cx;
  const qy = dy - cy;
  const sx = ax - bx + cx - dx;
  const sy = ay - by + cy - dy;
  const size = px * qy - qx * py;
  const g = (sx * qy - qx * sy) / size;
  const k = (px * sy - sx * py) / size;
  return [(bx - ax + g * bx) / w, (dx - ax + k * dx) / h, ax, (by - ay + g * by) / w, (dy - ay + k * dy) / h, ay, g / w, k / h, 1];
}

/** The same matrix backwards: from the photograph to the flat sheet. */
function liftFrom(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
}

function matrix(m: number[]): string {
  const [a, b, c, d, e, f, g, h, i] = m.map(value => value / m[8]);
  return \`matrix3d(\${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, i].join(',')})\`;
}

/** The cover as it lies in the photograph, clockwise from the top of the spine. */
const SCENE = {w: 1024, h: 768};
const COVER = {w: 410, h: 600};
const COVER_AT: Corner[] = [[206, 61], [585, 137], [451, 662], [33, 566]];
const TO_COVER = layOnto(COVER.w, COVER.h, COVER_AT);
const COVER_POSE = matrix(TO_COVER);
const CLOTH_POSE = matrix(liftFrom(TO_COVER));

// ============= LICHEN =============

type Species = 'map' | 'sunburst' | 'shield' | 'rim';
interface Shape {
  edge: string;
  inner: string;
  core: string;
  dots: string;
}

/** Seeded, so the same lichen grows every time. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** A lobed outline of radius 100 around the origin. */
function outline(random: () => number, scale: number, lobes: number, depth: number): string {
  const phases = [random() * 6.28, random() * 6.28, random() * 6.28];
  const points: string[] = [];
  for (let i = 0; i < 168; i++) {
    const a = (i / 168) * Math.PI * 2;
    const drift = 1 + 0.09 * Math.sin(a * 2 + phases[0]) + 0.05 * Math.sin(a * 3 + phases[1]);
    const lobe = 1 - depth * Math.abs(Math.sin((a * lobes) / 2 + phases[2] + 0.7 * Math.sin(a * 5 + phases[0]))) ** 6;
    const r = 100 * scale * drift * lobe;
    points.push(\`\${(Math.cos(a) * r).toFixed(1)} \${(Math.sin(a) * r).toFixed(1)}\`);
  }
  return \`M\${points.join('L')}Z\`;
}

/** Fruiting cups or cracked plates, packed the way seeds pack in a sunflower. */
function dots(random: () => number, count: number, reach: number, size: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + random() * 0.3;
    const far = Math.sqrt((i + 0.5) / count) * reach;
    const r = size * (0.7 + random() * 0.6);
    const x = Math.cos(a) * far;
    const y = Math.sin(a) * far;
    d += \`M\${(x - r).toFixed(1)} \${y.toFixed(1)}a\${r.toFixed(1)} \${(r * 0.88).toFixed(1)} 0 1 0 \${(r * 2).toFixed(1)} 0a\${r.toFixed(1)} \${(r * 0.88).toFixed(1)} 0 1 0 \${(-r * 2).toFixed(1)} 0\`;
  }
  return d;
}

function makeShape(species: Species, seed: number): Shape {
  const random = seeded(seed);
  const [lobes, depth] = {map: [11, 0.07], sunburst: [30, 0.2], shield: [22, 0.24], rim: [13, 0.08]}[species];
  return {
    edge: outline(random, 1, lobes, depth),
    inner: outline(random, species === 'map' ? 0.9 : 0.8, lobes, depth * 0.7),
    core: outline(random, 0.5, Math.round(lobes / 2), depth * 0.5),
    dots: {
      map: () => dots(random, 150, 88, 6.7),
      sunburst: () => dots(random, 46, 50, 5),
      shield: () => dots(random, 26, 36, 3.4),
      rim: () => dots(random, 74, 80, 4.6),
    }[species](),
  };
}

const PAINT: Record<Species, {edge: string; inner: string; core: string; dots: string}> = {
  map: {edge: '#15181A', inner: '#23281C', core: '#23281C', dots: '#CBD63B'},
  sunburst: {edge: '#FFC021', inner: '#F79A15', core: '#E9790C', dots: '#B94A06'},
  shield: {edge: '#D3DDD2', inner: '#B4C4B8', core: '#93A89C', dots: '#6A5648'},
  rim: {edge: '#F1EFE2', inner: '#DEDCCB', core: '#D2D0BF', dots: '#4A4238'},
};

function LichenBody({species, shape}: {species: Species; shape: Shape}) {
  const paint = PAINT[species];
  return (
    <>
      <path d={shape.edge} fill="#0B0D0E" opacity="0.35" transform="translate(1.5 3)" />
      <path d={shape.edge} fill={paint.edge} />
      <path d={shape.inner} fill={paint.inner} />
      <path d={shape.core} fill={paint.core} />
      <path d={shape.dots} fill={paint.dots} />
    </>
  );
}

const SPECIMENS: Record<Species, Shape> = {map: makeShape('map', 11), sunburst: makeShape('sunburst', 5), shield: makeShape('shield', 23), rim: makeShape('rim', 8)};

interface Patch {
  species: Species;
  x: number;
  y: number;
  /** Radius when it runs out of room. */
  full: number;
  born: number;
  shape: Shape;
}
/** Where lichen lands on the cover. The last few reach the words. */
const PATCHES: Patch[] = (
  [
    ['sunburst', 296, 392, 92, 0],
    ['shield', 118, 470, 104, 6],
    ['map', 214, 548, 70, 18],
    ['rim', 366, 516, 74, 24],
    ['map', 26, 356, 58, 34],
    ['sunburst', 40, 590, 66, 40],
    ['rim', 196, 372, 48, 58],
    ['map', 384, 300, 46, 70],
    ['sunburst', 318, 604, 48, 74],
    ['shield', 300, 268, 44, 104],
    ['sunburst', 14, 246, 58, 128],
    ['rim', 104, 292, 50, 146],
    ['map', 214, 232, 60, 172],
    ['shield', 390, 176, 74, 178],
    ['sunburst', 122, 152, 70, 206],
    ['rim', 262, 110, 78, 226],
    ['map', 24, 66, 82, 236],
    ['sunburst', 372, 26, 74, 258],
    ['shield', 164, 22, 72, 270],
  ] as [Species, number, number, number, number][]
).map(([species, x, y, full, born], i) => ({species, x, y, full, born, shape: makeShape(species, 31 + i * 17)}));

// ============= FIXTURES =============

const NOW = 2027;
interface Kind {
  id: Species;
  name: string;
  latin: string;
  /** Outward growth in millimetres each year. */
  rate: number;
  where: string;
}
const KINDS: Kind[] = [
  {id: 'map', name: 'Map lichen', latin: 'Rhizocarpon geographicum', rate: 0.45, where: 'Bare rock and old slate, high up. Yellow-green with black borders, like a map of small countries.'},
  {id: 'sunburst', name: 'Sunburst lichen', latin: 'Xanthoria parietina', rate: 2.1, where: 'Roofs, gravestones, and the wall where the gulls sit. It likes salt and droppings.'},
  {id: 'shield', name: 'Crottle', latin: 'Parmelia saxatilis', rate: 2.8, where: 'Shaded walls and oak bark. Grey, leafy, and once used to dye tweed brown.'},
  {id: 'rim', name: 'Black shields', latin: 'Tephromela atra', rate: 0.9, where: 'Churches near the sea. White crust with cups as dark as poppy seeds.'},
];
const EVENTS = [
  {year: 1759, text: 'Before Halley’s comet came back on time'},
  {year: 1804, text: 'Before the first steam railway'},
  {year: 1876, text: 'Before the telephone'},
  {year: 1903, text: 'Before anyone had flown'},
  {year: 1928, text: 'Before sliced bread'},
  {year: 1957, text: 'Before the first satellite'},
  {year: 1969, text: 'Before anyone stood on the moon'},
  {year: 1989, text: 'Before the web'},
  {year: 2007, text: 'Before you had a phone with no buttons'},
  {year: 2027, text: 'Quite recently, for a lichen'},
];

interface Page {
  chapter: string;
  title?: string;
  text: string[];
  figure?: Species;
  caption?: string;
}
const CHAPTERS = [
  {name: 'The wall', at: 0},
  {name: 'Two of them', at: 4},
  {name: 'What stone keeps', at: 6},
];
const PAGES: Page[] = [
  {
    chapter: 'The wall',
    title: 'The wall',
    text: [
      'The wall behind my mother’s house was built in 1911 by a man who was paid by the yard and hurried. You can see where he hurried. The stones near the gate sit like loaves. The stones by the road sit like teeth.',
      'I had walked past it for thirty years before I noticed that it was orange. Not painted. Orange in patches, each about the size of a plate, each with a paler rim, as if the wall had been set for dinner and then stood on its side.',
    ],
  },
  {
    chapter: 'The wall',
    text: [
      'I drew round one of them in pencil. I was forty-one, out of work, and not well, and it seemed a reasonable thing to do with a Tuesday.',
      'A year later I came back with the same pencil. The orange had gone past my line by the thickness of a coin.',
    ],
    figure: 'sunburst',
    caption: 'Sunburst lichen. The pencil line is still there, some way in.',
  },
  {
    chapter: 'The wall',
    text: [
      'Two millimetres. I measured it four times. In that year I had moved house, buried a dog, and learned to say the word “remission” without lowering my voice. The lichen had gone two millimetres and it had not stopped once.',
      'I did the sum on the back of a seed packet. If it had always gone at that pace, it had landed on the wall in the spring my mother was born.',
    ],
  },
  {
    chapter: 'The wall',
    text: [
      'She came out to see what I was laughing at. I told her the wall was her age. She looked at it for a long time, the way you would look at someone across a waiting room.',
      '“It’s kept better than me,” she said, and went in to put the kettle on.',
      'That was the first page of this book, though I did not know it, and wrote it down only so as not to lose the number.',
    ],
  },
  {
    chapter: 'Two of them',
    title: 'Two of them',
    text: [
      'A lichen is not a plant. It is not really an “it”. It is a fungus that has taken in an alga, or been moved in on, and the two have stayed together so long that nobody can agree which one owns the house.',
      'The fungus builds the walls. The alga does the cooking.',
    ],
    figure: 'shield',
    caption: 'Crottle. Leafy, grey, and a couple.',
  },
  {
    chapter: 'Two of them',
    text: [
      'Apart, in a dish in a laboratory, they do badly. The fungus is a smear. The alga is a green film you would wipe off a window. Neither looks like anything you would draw round.',
      'Together they can live on glass. They have lived outside a space station for eighteen months and come home hungry. I asked the woman who ran that experiment what surprised her most. She thought about it. “That they never blamed each other,” she said.',
    ],
  },
  {
    chapter: 'What stone keeps',
    title: 'What stone keeps',
    text: [
      'Go to a graveyard with a ruler. The stones are dated for you. Find the largest circle on each one, measure across it, and write down the year cut into the stone above.',
      'By the third row you have a clock. By the last row you can read the wall outside, which nobody dated at all.',
    ],
    figure: 'map',
    caption: 'Map lichen. The black border is where one ends and the next begins.',
  },
  {
    chapter: 'What stone keeps',
    text: [
      'Geologists use it to date landslides. A man in Norway used it to win an argument about a boundary. I used it to find my grandmother, whose name had gone from the stone but whose lichen had not.',
      'It was a hundred and four millimetres across. I sat down next to it. We were, near enough, the same distance from the beginning.',
    ],
  },
];

const TALKS = [
  {id: 't1', day: '4 March', place: 'Toppings, Edinburgh', what: 'Launch night, with a wall', seats: 22},
  {id: 't2', day: '11 March', place: 'Natural History Museum, London', what: 'In conversation with a mycologist', seats: 140},
  {id: 't3', day: '20 March', place: 'St Mary’s churchyard, Whitby', what: 'Bring a ruler and a coat', seats: 9},
  {id: 't4', day: '2 April', place: 'Hay, in the big tent', what: 'Reading and questions', seats: 310},
];
const EDITIONS = [
  {id: 'hard', name: 'Hardback', note: '312 pages, sewn, with forty drawings', price: 28},
  {id: 'ebook', name: 'E-book', note: 'Drawings in colour, any reader', price: 14},
  {id: 'audio', name: 'Audiobook', note: 'Read by Bram, seven hours, one dog', price: 22},
  {id: 'stone', name: 'Slate edition', note: 'Bound in real slate, numbered, 200 made', price: 160},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1F2527, #FFC021)',
  '--color-text-accent': 'light-dark(#1F2527, #FFC021)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1405)',
  '--color-accent-muted': 'light-dark(rgba(31, 37, 39, 0.1), rgba(255, 192, 33, 0.16))',
  '--color-neutral': 'light-dark(rgba(31, 37, 39, 0.1), rgba(236, 236, 224, 0.15))',
  '--color-background-body': 'light-dark(#F6F7F3, #14181A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D2225)',
  '--color-background-card': 'light-dark(#FFFFFF, #1D2225)',
  '--color-text-primary': 'light-dark(#1F2527, #ECECE0)',
  '--color-text-secondary': 'light-dark(#565E60, #A9AEA9)',
  '--color-border': 'light-dark(rgba(31, 37, 39, 0.16), rgba(236, 236, 224, 0.16))',
  '--color-track': 'light-dark(rgba(31, 37, 39, 0.22), rgba(236, 236, 224, 0.26))',
  '--text-label-size': '15px',
  '--bk-hero': 'light-dark(#EFC25A, #1F2629)',
  '--bk-hero-ink': 'light-dark(#241A02, #FFC021)',
  '--bk-hero-soft': 'light-dark(#4A3806, #C9CDC4)',
  '--bk-paper': 'light-dark(#FFFEF9, #262C2F)',
  '--bk-gutter': 'light-dark(rgba(60, 50, 20, 0.16), rgba(0, 0, 0, 0.42))',
} as CSSProperties;

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const turnOn = stylex.keyframes({from: {transform: 'rotateY(0deg)'}, to: {transform: 'rotateY(-180deg)'}});
const turnBack = stylex.keyframes({from: {transform: 'rotateY(-180deg)'}, to: {transform: 'rotateY(0deg)'}});
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'translateX(12px)'}});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 17, lineHeight: '26px'},
  wrap: {maxWidth: 1272, marginInline: 'auto', paddingInline: {default: 36, [PHONE]: 20}},
  top: {backgroundColor: 'var(--bk-hero)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1200, marginInline: 'auto', color: 'var(--bk-hero-ink)'},
  brand: {marginInlineEnd: 'auto', fontFamily: SERIF, fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em', whiteSpace: 'nowrap'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- hero ----
  hero: {position: 'relative', backgroundColor: 'var(--bk-hero)', color: 'var(--bk-hero-ink)', overflow: 'hidden'},
  heroIn: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 580px)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: {default: 40, [PHONE]: 24}, alignItems: 'center', paddingBlockStart: {default: 20, [PHONE]: 20}, paddingBlockEnd: {default: 64, [PHONE]: 44}},
  h1: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 'clamp(80px, 7.5vw, 110px)', [STACK]: 96, [PHONE]: 62}, lineHeight: 0.93, fontWeight: 500, letterSpacing: '-0.045em'},
  by: {margin: 0, marginBlockStart: {default: 24, [PHONE]: 16}, color: 'inherit', fontFamily: SERIF, fontSize: {default: 25, [PHONE]: 21}, lineHeight: 1.3},
  lede: {margin: 0, marginBlockStart: 18, color: 'var(--bk-hero-soft)', fontSize: 18, lineHeight: '28px', maxWidth: 440, textWrap: 'pretty'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 10, marginBlockStart: 30},
  cta: {height: 48, paddingInline: 24, fontSize: 17},

  // ---- the book ----
  stage: {display: 'grid', justifyItems: 'center', rowGap: {default: 44, [PHONE]: 28}, paddingBlockStart: {default: 26, [PHONE]: 6}},
  // The photograph is laid out at its own size, then scaled to the frame, so
  // everything on the cover can be placed in the photograph's own pixels.
  frame: {position: 'relative', width: '100%', aspectRatio: {default: '4 / 3', [PHONE]: '1'}, overflow: 'hidden', borderRadius: 6, backgroundColor: '#8A6238', boxShadow: '0 30px 60px -28px rgba(40, 24, 0, 0.6)'},
  scene: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, width: 1024, height: 768, transformOrigin: '0 0'},
  scenePhoto: {display: 'block', width: 1024, height: 768, maxWidth: 'none'},
  cover: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, width: 410, height: 600, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', transformOrigin: '0 0', perspective: 1500, perspectiveOrigin: '60% 40%', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 6}, outlineColor: '#FFFFFF', outlineOffset: -6},
  leaf: {position: 'absolute', insetBlockStart: 7, insetBlockEnd: 8, insetInlineStart: 14, insetInlineEnd: 6, opacity: 0, backgroundColor: '#FFFDF4', color: '#23292C', fontFamily: SERIF, textAlign: 'start', paddingInlineStart: 52, paddingInlineEnd: 34, paddingBlock: 54, boxShadow: 'inset 44px 0 44px -30px rgba(60,40,0,0.5), 3px 4px 0 -1px #E4DABF'},
  leafOn: {opacity: 1},
  leafTitle: {display: 'block', fontSize: 42, lineHeight: '49px', marginBlockEnd: 26},
  leafText: {display: 'block', fontSize: 27, lineHeight: '38px'},
  lid: {position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transformOrigin: '14px 50%', transform: 'rotateY(0deg)', transitionProperty: 'transform', transitionDuration: {default: '1000ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.45, 0.05, 0.2, 1)'},
  lidOpen: {transform: 'rotateY(-122deg)'},
  face: {position: 'absolute', inset: 0, backfaceVisibility: 'hidden'},
  board: {borderRadius: '2px 5px 5px 2px', overflow: 'hidden'},
  cloth: {position: 'absolute', insetBlockStart: 0, insetInlineStart: 0, width: 1024, height: 768, maxWidth: 'none', transformOrigin: '0 0'},
  inside: {borderRadius: '5px 2px 2px 5px', overflow: 'hidden', backgroundColor: '#37524A', transform: 'rotateY(180deg)', boxShadow: 'inset -30px 0 40px -20px rgba(0,0,0,0.45)'},
  // The window's light, taken from the photograph and laid back over the cover.
  light: {position: 'absolute', inset: 0, width: 1024, height: 768, maxWidth: 'none', pointerEvents: 'none', mixBlendMode: 'multiply', filter: 'grayscale(1) brightness(1.75) contrast(1.35)', opacity: 0.62, transitionProperty: 'opacity', transitionDuration: {default: '400ms', [REDUCED]: '0ms'}},
  lightOpen: {opacity: 0.4},
  coverArt: {position: 'relative', display: 'block', width: '100%', height: '100%'},
  grow: {transitionProperty: 'transform', transitionDuration: {default: '700ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)'},
  dial: {width: '100%', maxWidth: 440},
  dialHead: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBlockEnd: 4},
  dialYears: {fontFamily: SERIF, fontSize: 25, lineHeight: '32px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},

  // ---- shared ----
  section: {paddingBlockStart: {default: 116, [PHONE]: 76}},
  h2: {margin: 0, color: 'inherit', fontFamily: SERIF, fontSize: {default: 62, [PHONE]: 42}, lineHeight: 1.02, fontWeight: 500, letterSpacing: '-0.035em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 16, color: 'var(--color-text-secondary)', fontSize: 18, lineHeight: '28px', maxWidth: 480, textWrap: 'pretty'},
  strong: {fontWeight: 650},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},

  // ---- reader ----
  readHead: {display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', marginBlockEnd: 32},
  chapters: {display: 'flex', flexWrap: 'wrap', gap: 4, marginInlineStart: {default: 0, [PHONE]: -12}},
  spread: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '1fr 1fr', [PHONE]: '1fr'}, height: {default: 640, [PHONE]: 590}, perspective: 2600, backgroundColor: 'var(--bk-paper)', borderRadius: 3, boxShadow: '0 0 0 1px var(--color-border), 5px 5px 0 -1px var(--bk-paper), 5px 5px 0 0 var(--color-border), 10px 10px 0 -1px var(--bk-paper), 10px 10px 0 0 var(--color-border), 0 34px 60px -30px rgba(30,24,6,0.4)'},
  page: {position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, paddingInline: {default: 'clamp(32px, 5vw, 76px)', [PHONE]: 24}, paddingBlockStart: {default: 56, [PHONE]: 34}, paddingBlockEnd: {default: 26, [PHONE]: 18}, backgroundColor: 'var(--bk-paper)', fontFamily: SERIF, fontSize: {default: 21.5, [STACK]: 18}, lineHeight: {default: '34px', [STACK]: '29px'}},
  pageLeft: {backgroundImage: {default: 'linear-gradient(to left, var(--bk-gutter), transparent 9%)', [PHONE]: 'none'}},
  pageRight: {backgroundImage: 'linear-gradient(to right, var(--bk-gutter), transparent 9%)'},
  pageTitle: {margin: 0, marginBlockEnd: 26, color: 'inherit', fontFamily: 'inherit', fontSize: {default: 38, [PHONE]: 31}, lineHeight: 1.1, fontWeight: 500, letterSpacing: '-0.02em'},
  para: {margin: 0, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textIndent: {default: '1.4em', ':first-of-type': 0}, hyphens: 'auto', textWrap: 'pretty'},
  figure: {display: 'flex', alignItems: 'center', gap: 20, margin: 0, marginBlockStart: 26},
  figureArt: {flexShrink: 0, width: {default: 184, [PHONE]: 104}, height: {default: 184, [PHONE]: 104}},
  figcap: {fontSize: 16, lineHeight: '23px', fontStyle: 'italic', color: 'var(--color-text-secondary)'},
  folio: {marginBlockStart: 'auto', textAlign: 'center', fontSize: 15, color: 'var(--color-text-secondary)'},
  turning: {position: 'absolute', insetBlock: 0, insetInlineStart: '50%', width: '50%', transformStyle: 'preserve-3d', transformOrigin: 'left center', animationDuration: '760ms', animationTimingFunction: 'cubic-bezier(0.45, 0.05, 0.25, 1)', animationFillMode: 'both'},
  turnOn: {animationName: turnOn},
  turnBack: {animationName: turnBack},
  verso: {transform: 'rotateY(180deg)'},
  arrive: {animationName: {default: 'none', [PHONE]: arrive, [REDUCED]: 'none'}, animationDuration: '260ms'},
  pager: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginBlockStart: 34},

  // ---- the stone ----
  stone: {position: 'relative', marginBlockStart: {default: 116, [PHONE]: 76}, overflow: 'hidden', backgroundColor: '#2B3235', color: '#F3F2E6', colorScheme: 'dark'},
  grain: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  stoneIn: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 480px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 28, alignItems: 'center', paddingBlock: {default: 96, [PHONE]: 60}},
  onStone: {color: '#C6CBC3'},
  kinds: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBlockStart: 30},
  kind: {display: 'grid', justifyItems: 'center', alignContent: 'start', gap: 8, padding: 6, paddingBlockEnd: 10, borderWidth: 0, borderRadius: 10, backgroundColor: {default: 'transparent', ':hover': 'rgba(255,255,255,0.07)'}, color: 'inherit', font: 'inherit', fontSize: 15, lineHeight: '19px', cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineColor: '#FFC021'},
  kindOn: {backgroundColor: {default: 'rgba(255,255,255,0.14)', ':hover': 'rgba(255,255,255,0.14)'}},
  kindArt: {width: '100%', maxWidth: 84, aspectRatio: 1},
  where: {margin: 0, marginBlockStart: 18, marginBlockEnd: 16, minHeight: 78, color: '#C6CBC3', fontSize: 17, lineHeight: '26px', textWrap: 'pretty'},
  answer: {display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap', marginBlockStart: 28},
  answerBig: {fontFamily: SERIF, fontSize: {default: 92, [PHONE]: 68}, lineHeight: 1, letterSpacing: '-0.04em', color: '#FFC021', fontVariantNumeric: 'tabular-nums'},
  rock: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},

  // ---- author ----
  portrait: {display: 'block', width: '100%', maxWidth: 440, aspectRatio: '4 / 5', objectFit: 'cover', objectPosition: '42% 50%', borderRadius: 6, marginBlockEnd: 32},
  author: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 440px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 40},
  talk: {display: 'grid', gridTemplateColumns: {default: '108px minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr) auto'}, alignItems: 'center', columnGap: 20, paddingBlock: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  talkDay: {fontFamily: SERIF, fontSize: 20, gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},
  save: {minWidth: 116},

  // ---- quote and editions ----
  quote: {margin: 0, fontFamily: SERIF, fontSize: {default: 'clamp(40px, 4.2vw, 60px)', [PHONE]: 31}, lineHeight: 1.14, letterSpacing: '-0.025em', maxWidth: 1040, textWrap: 'balance'},
  source: {marginBlockStart: 20, color: 'var(--color-text-secondary)'},
  editions: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 440px) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 32, alignItems: 'start'},
  edition: {display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto', alignItems: 'center', width: '100%', columnGap: 12, paddingBlock: 16, paddingInline: 0, borderWidth: 0, borderBlockStartWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, color: 'inherit', font: 'inherit', textAlign: 'start', cursor: 'pointer', outlineStyle: 'solid', outlineWidth: {default: 0, ':focus-visible': 2}, outlineColor: 'var(--color-accent)'},
  editionName: {fontFamily: SERIF, fontSize: 25, lineHeight: '32px'},
  radio: {width: 20, height: 20, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-secondary)'},
  radioOn: {borderWidth: 6, borderColor: 'var(--color-accent)'},
  price: {fontFamily: SERIF, fontSize: 25, fontVariantNumeric: 'tabular-nums'},
  buy: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', paddingBlockStart: 22, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  footer: {marginBlockStart: {default: 116, [PHONE]: 76}, paddingBlock: 40, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', color: 'var(--color-text-secondary)', fontSize: 16},
  footIn: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16},
  footLinks: {display: 'flex', flexWrap: 'wrap', columnGap: 20},
  footLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3},
  order: {display: 'grid', gap: 18, paddingInline: 16, paddingBlockEnd: 12},
  orderFoot: {display: 'flex', justifyContent: 'flex-end'},
});

// ============= THE BOOK =============

/** Rough slate: turbulence lit from the upper left. */
function SlateFilter({id}: {id: string}) {
  return (
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="4" seed="9" />
      <feDiffuseLighting lightingColor="#7C878B" surfaceScale="2.6" diffuseConstant="0.72">
        <feDistantLight azimuth="235" elevation="42" />
      </feDiffuseLighting>
      <feComposite operator="in" in2="SourceGraphic" />
    </filter>
  );
}

function Cover({years}: {years: number}) {
  return (
    <svg viewBox="0 0 410 600" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.coverArt)}>
      <g fill="#0B1410" fontFamily={SERIF} fontWeight="600">
        <text x="58" y="104" fontSize="66" letterSpacing="-0.04em">
          A Milli-
        </text>
        <text x="58" y="164" fontSize="66" letterSpacing="-0.04em">
          metre
        </text>
        <text x="58" y="224" fontSize="66" letterSpacing="-0.04em">
          a Year
        </text>
        <text x="60" y="268" fontSize="25">
          Bram Oakes
        </text>
      </g>
      {PATCHES.map((patch, i) => {
        const size = Math.max(0, Math.min(patch.full, (years - patch.born) * 0.78)) / 100;
        return (
          <g key={i} transform={\`translate(\${patch.x} \${patch.y})\`}>
            <g style={{transform: \`scale(\${size.toFixed(3)})\`}} {...stylex.props(s.grow)}>
              <LichenBody species={patch.species} shape={patch.shape} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function Book({years, isOpen, onToggle}: {years: number; isOpen: boolean; onToggle: () => void}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(580 / SCENE.w);
  useEffect(() => {
    if (!frameRef.current) return;
    // The frame keeps the full height of the photograph and crops from the right.
    const watch = new ResizeObserver(([entry]) => setScale(entry.contentRect.height / SCENE.h));
    watch.observe(frameRef.current);
    return () => watch.disconnect();
  }, []);
  const outlineOfCover = \`polygon(\${COVER_AT.map(([x, y]) => \`\${x}px \${y}px\`).join(',')})\`;
  return (
    <div ref={frameRef} {...stylex.props(s.frame)}>
      <div style={{transform: \`scale(\${scale})\`}} {...stylex.props(s.scene)}>
        <img src={BOOK_PHOTO} alt="A cloth-bound book in window light on an oak table, with a mug of tea and a pair of glasses" decoding="async" draggable={false} {...stylex.props(s.scenePhoto)} />
        <button type="button" aria-label={isOpen ? 'Close the book' : 'Open the book'} onClick={onToggle} style={{transform: COVER_POSE}} {...stylex.props(s.cover)}>
          <span {...stylex.props(s.leaf, isOpen && s.leafOn)}>
            <span {...stylex.props(s.leafTitle)}>For my mother, who is older than the wall</span>
            <span {...stylex.props(s.leafText)}>and who asked, when I told her what I was writing, whether anything happens in it.</span>
          </span>
          <span {...stylex.props(s.lid, isOpen && s.lidOpen)}>
            <span {...stylex.props(s.face, s.board)}>
              <img src={BOOK_PHOTO} alt="" decoding="async" draggable={false} style={{transform: CLOTH_POSE}} {...stylex.props(s.cloth)} />
              <Cover years={years} />
            </span>
            <span {...stylex.props(s.face, s.inside)}>
              <svg viewBox="0 0 410 600" preserveAspectRatio="xMidYMid slice" aria-hidden {...stylex.props(s.coverArt)}>
                {PATCHES.slice(0, 12).map((patch, i) => (
                  <path key={i} d={patch.shape.edge} transform={\`translate(\${patch.x} \${patch.y}) scale(\${(patch.full / 80).toFixed(2)})\`} fill="none" stroke="#CBD63B" strokeOpacity="0.8" strokeWidth="1" />
                ))}
              </svg>
            </span>
          </span>
        </button>
        <img src={BOOK_PHOTO} alt="" aria-hidden decoding="async" draggable={false} style={{clipPath: outlineOfCover}} {...stylex.props(s.light, isOpen && s.lightOpen)} />
      </div>
    </div>
  );
}

function ageOfCover(years: number): string {
  if (years === 0) return 'Fresh from the printer';
  if (years < 60) return 'The first patches take hold';
  if (years < 150) return 'About as old as your street';
  if (years < 260) return 'Closing in on the title';
  if (years < 330) return 'Bram has disappeared';
  return 'It belongs to the lichen now';
}

// ============= READER =============

function PageView({index, side}: {index: number; side: 'left' | 'right'}) {
  const page = PAGES[index];
  return (
    <div {...stylex.props(s.page, side === 'left' && s.pageLeft, side === 'right' && s.pageRight)}>
      {page.title && <h3 {...stylex.props(s.pageTitle)}>{page.title}</h3>}
      {page.text.map(text => (
        <p key={text} {...stylex.props(s.para)}>
          {text}
        </p>
      ))}
      {page.figure && (
        <figure {...stylex.props(s.figure)}>
          <svg viewBox="-116 -116 232 232" aria-hidden {...stylex.props(s.figureArt)}>
            <LichenBody species={page.figure} shape={SPECIMENS[page.figure]} />
            {page.figure === 'sunburst' && <circle r="62" fill="none" stroke="#2B3235" strokeWidth="1.6" strokeDasharray="5 1.5" />}
          </svg>
          <figcaption {...stylex.props(s.figcap)}>{page.caption}</figcaption>
        </figure>
      )}
      <span {...stylex.props(s.folio)}>{index + 11}</span>
    </div>
  );
}

function Reader() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<{to: number; isForward: boolean} | null>(null);
  useEffect(() => {
    if (!turn) return;
    const timer = window.setTimeout(() => {
      setAt(turn.to);
      setTurn(null);
    }, 760);
    return () => window.clearTimeout(timer);
  }, [turn]);
  const step = isPhone ? 1 : 2;
  const here = isPhone ? at : at - (at % 2);
  const goTo = (to: number) => {
    if (turn || to === here || to < 0 || to >= PAGES.length) return;
    if (isPhone || isStill) setAt(to);
    else setTurn({to, isForward: to > here});
  };
  const target = turn ? turn.to : here;
  const chapter = CHAPTERS.filter(item => item.at <= target).at(-1);
  // While a leaf is in the air, the pages under it are already the next ones.
  const left = turn && !turn.isForward ? turn.to : here;
  const right = turn && turn.isForward ? turn.to + 1 : here + 1;
  return (
    <>
      <div {...stylex.props(s.readHead)}>
        <h2 {...stylex.props(s.h2)}>Read some of it</h2>
        <div role="group" aria-label="Chapters" {...stylex.props(s.chapters)}>
          {CHAPTERS.map(item => {
            const isOn = item === chapter;
            return <Button key={item.name} size="lg" variant={isOn ? 'secondary' : 'ghost'} aria-pressed={isOn} label={item.name} onClick={() => goTo(item.at)} />;
          })}
        </div>
      </div>
      <div aria-live="polite" {...stylex.props(s.spread)}>
        <div key={\`l\${isPhone ? here : 'x'}\`} {...stylex.props(s.arrive)}>
          <PageView index={left} side="left" />
        </div>
        {!isPhone && <PageView index={right} side="right" />}
        {turn && (
          <div {...stylex.props(s.turning, turn.isForward ? s.turnOn : s.turnBack)}>
            <div {...stylex.props(s.face)}>
              <PageView index={turn.isForward ? here + 1 : turn.to + 1} side="right" />
            </div>
            <div {...stylex.props(s.face, s.verso)}>
              <PageView index={turn.isForward ? turn.to : here} side="left" />
            </div>
          </div>
        )}
      </div>
      <div {...stylex.props(s.pager)}>
        <IconButton size="lg" label="Page back" icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />} isDisabled={target === 0} onClick={() => goTo(here - step)} />
        <span {...stylex.props(s.num, s.quiet)}>{isPhone ? \`Page \${target + 11}\` : \`Pages \${target + 11} and \${target + 12}\`}</span>
        <IconButton size="lg" label="Page forward" icon={<Icon icon={ArrowRightIcon} size="md" color="inherit" />} isDisabled={target + step >= PAGES.length} onClick={() => goTo(here + step)} />
      </div>
    </>
  );
}

// ============= THE STONE =============

function Stone() {
  const [kindId, setKindId] = useState<Species>('sunburst');
  const [width, setWidth] = useState(164);
  const kind = KINDS.find(item => item.id === kindId) ?? KINDS[0];
  const age = Math.round(width / 2 / kind.rate);
  const year = NOW - age;
  const event = EVENTS.find(item => year < item.year) ?? EVENTS[EVENTS.length - 1];
  // The drawing is to scale: 2.4 units to the millimetre, beside a 23 mm coin.
  const k = 2.4;
  return (
    <div {...stylex.props(s.wrap, s.stoneIn)}>
      <div>
        <h2 {...stylex.props(s.h2)}>How old is yours?</h2>
        <p {...stylex.props(s.sub, s.onStone)}>Find the biggest one on your wall, measure straight across it, and match it here.</p>
        <div role="radiogroup" aria-label="Kind of lichen" {...stylex.props(s.kinds)}>
          {KINDS.map(item => {
            const isOn = item.id === kindId;
            return (
              <button key={item.id} type="button" role="radio" aria-checked={isOn} onClick={() => setKindId(item.id)} {...stylex.props(s.kind, isOn && s.kindOn)}>
                <svg viewBox="-114 -114 228 228" aria-hidden {...stylex.props(s.kindArt)}>
                  <LichenBody species={item.id} shape={SPECIMENS[item.id]} />
                </svg>
                {item.name}
              </button>
            );
          })}
        </div>
        <p {...stylex.props(s.where)}>
          <em>{kind.latin}.</em> {kind.where}
        </p>
        <div {...stylex.props(s.dialHead)}>
          <span>Across the widest part</span>
          <span {...stylex.props(s.strong, s.num)}>{width} mm</span>
        </div>
        <Slider label="Width in millimetres" isLabelHidden valueDisplay="none" min={6} max={180} value={width} onChange={setWidth} formatValue={value => \`\${value} mm\`} />
      </div>
      <div>
        <svg viewBox="0 0 600 470" role="img" aria-label={\`\${kind.name}, \${width} millimetres across, beside a coin\`} {...stylex.props(s.rock)}>
          <g transform="translate(300 236)">
            <g style={{transform: \`scale(\${((width * k) / 200).toFixed(3)})\`}} {...stylex.props(s.grow)}>
              <LichenBody species={kind.id} shape={SPECIMENS[kind.id]} />
            </g>
          </g>
          <g transform="translate(548 408)">
            <circle r={(23 * k) / 2} cy="3" fill="#0B0D0E" opacity="0.4" />
            <circle r={(23 * k) / 2} fill="#C98F5A" />
            <circle r={(23 * k) / 2 - 3} fill="none" stroke="#8A5628" strokeWidth="1.2" />
            <text textAnchor="middle" y="8" fontFamily={SERIF} fontSize="23" fill="#5C3412">
              2p
            </text>
          </g>
        </svg>
        <div aria-live="polite" {...stylex.props(s.answer)}>
          <span {...stylex.props(s.answerBig)}>{year}</span>
          <span>
            {age} years old
            <br />
            <span {...stylex.props(s.onStone)}>{event.text}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ============= AUTHOR AND EDITIONS =============

function Talks() {
  const [saved, setSaved] = useState<string[]>([]);
  return (
    <div>
      {TALKS.map(talk => {
        const isSaved = saved.includes(talk.id);
        return (
          <div key={talk.id} {...stylex.props(s.talk)}>
            <span {...stylex.props(s.talkDay)}>{talk.day}</span>
            <span>
              <span {...stylex.props(s.strong)}>{talk.place}</span>
              <br />
              <span {...stylex.props(s.quiet, s.num)}>
                {talk.what}. {talk.seats - (isSaved ? 1 : 0)} seats left.
              </span>
            </span>
            <Button
              size="lg"
              variant={isSaved ? 'primary' : 'secondary'}
              aria-pressed={isSaved}
              label={isSaved ? 'Saved' : 'Save a seat'}
              icon={isSaved ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
              onClick={() => setSaved(now => (isSaved ? now.filter(id => id !== talk.id) : [...now, talk.id]))}
              xstyle={s.save}
            />
          </div>
        );
      })}
    </div>
  );
}

function Order({edition, onClose}: {edition: (typeof EDITIONS)[number]; onClose: () => void}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isDone, setDone] = useState(false);
  const submit = () => {
    if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setDone(true);
    else setError(email.trim() === '' ? 'Enter your email' : 'That address is missing something');
  };
  return (
    <>
      <DialogHeader title={isDone ? 'It is on its way, slowly' : \`\${edition.name}, $\${edition.price}\`} onOpenChange={onClose} />
      <div {...stylex.props(s.order)}>
        {isDone ? (
          <p role="status" {...stylex.props(s.sub)}>
            We wrote to {email.trim()} with a link to pay. Books leave the warehouse on 4 March, which for a lichen is tomorrow.
          </p>
        ) : (
          <TextInput
            type="email"
            size="lg"
            label="Your email"
            description="We send a link to pay, then nothing else"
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
        <div {...stylex.props(s.orderFoot)}>{isDone ? <Button size="lg" variant="primary" label="Done" onClick={onClose} /> : <Button size="lg" variant="primary" label="Reserve a copy" onClick={submit} />}</div>
      </div>
    </>
  );
}

function Editions({picked, onPick, onOrder}: {picked: string; onPick: (id: string) => void; onOrder: () => void}) {
  const edition = EDITIONS.find(item => item.id === picked) ?? EDITIONS[0];
  return (
    <div>
      <div role="radiogroup" aria-label="Edition">
        {EDITIONS.map(item => {
          const isOn = item.id === picked;
          return (
            <button key={item.id} type="button" role="radio" aria-checked={isOn} onClick={() => onPick(item.id)} {...stylex.props(s.edition)}>
              <span {...stylex.props(s.radio, isOn && s.radioOn)} />
              <span>
                <span {...stylex.props(s.editionName)}>{item.name}</span>
                <br />
                <span {...stylex.props(s.quiet)}>{item.note}</span>
              </span>
              <span {...stylex.props(s.price)}>\${item.price}</span>
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.buy)}>
        <span {...stylex.props(s.quiet)}>Out on 4 March {NOW}</span>
        <Button variant="primary" label={\`Order the \${edition.name.toLowerCase()}\`} onClick={onOrder} xstyle={s.cta} />
      </div>
    </div>
  );
}

// ============= PAGE =============

function Section({children, sectionRef}: {children: ReactNode; sectionRef?: RefObject<HTMLElement | null>}) {
  return (
    <section ref={sectionRef} {...stylex.props(s.wrap, s.section)}>
      {children}
    </section>
  );
}

export default function BookAuthorLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [years, setYears] = useState(116);
  const [isOpen, setOpen] = useState(false);
  const [picked, setPicked] = useState('hard');
  const [isOrdering, setOrdering] = useState(false);
  const readRef = useRef<HTMLElement>(null);
  const stoneRef = useRef<HTMLElement>(null);
  const talksRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'Read', onClick: () => go(readRef)},
    {label: 'Date your wall', onClick: () => go(stoneRef)},
    {label: 'Talks', onClick: () => go(talksRef)},
  ];
  const edition = EDITIONS.find(item => item.id === picked) ?? EDITIONS[0];
  const onHero = {'--color-text-primary': 'var(--bk-hero-ink)'} as CSSProperties;
  const onStone = {'--color-accent': '#FFC021', '--color-track': 'rgba(255,255,255,0.24)', '--color-text-primary': '#F3F2E6'} as CSSProperties;

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div style={onHero} {...stylex.props(s.header)}>
              <span {...stylex.props(s.brand)}>Bram Oakes</span>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Order" onClick={() => setOrdering(true)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section style={onHero} {...stylex.props(s.hero)}>
                <div {...stylex.props(s.wrap, s.heroIn)}>
                  <div>
                    <h1 {...stylex.props(s.h1)}>
                      A Millimetre
                      <br />a Year
                    </h1>
                    <p {...stylex.props(s.by)}>What lichen knows about time</p>
                    <p {...stylex.props(s.lede)}>The slowest thing on your street is alive. Bram Oakes drew round it in pencil and went back every spring for nine years.</p>
                    <div {...stylex.props(s.actions)}>
                      <Button variant="primary" label={\`Order it, $\${EDITIONS[0].price}\`} onClick={() => setOrdering(true)} xstyle={s.cta} />
                      <Button variant="ghost" label="Read a chapter" onClick={() => go(readRef)} xstyle={s.cta} />
                    </div>
                  </div>
                  <div {...stylex.props(s.stage)}>
                    <Book years={years} isOpen={isOpen} onToggle={() => setOpen(now => !now)} />
                    <div {...stylex.props(s.dial)}>
                      <div aria-live="polite" {...stylex.props(s.dialHead)}>
                        <span>{ageOfCover(years)}</span>
                        <span {...stylex.props(s.dialYears)}>{years} years</span>
                      </div>
                      <Slider label="Years left outside" isLabelHidden valueDisplay="none" min={0} max={380} step={2} value={years} onChange={setYears} formatValue={value => \`\${value} years\`} />
                    </div>
                  </div>
                </div>
              </section>

              <Section sectionRef={readRef}>
                <Reader />
              </Section>

              <section ref={stoneRef} style={onStone} {...stylex.props(s.stone)}>
                <svg aria-hidden {...stylex.props(s.grain)}>
                  <SlateFilter id="bk-wall" />
                  <rect width="100%" height="100%" fill="#2B3235" filter="url(#bk-wall)" opacity="0.5" />
                </svg>
                <Stone />
              </section>

              <Section>
                <blockquote {...stylex.props(s.quote)}>“I finished it, went outside, and apologised to my garden wall. Then I measured it.”</blockquote>
                <div {...stylex.props(s.source)}>Idris Penhallow, in the Harbour Review</div>
              </Section>

              <Section sectionRef={talksRef}>
                <div {...stylex.props(s.author)}>
                  <div>
                    <img src={AUTHOR_PHOTO} alt="Bram Oakes in a dark wool jumper, looking out of a studio window" decoding="async" {...stylex.props(s.portrait)} />
                    <h2 {...stylex.props(s.h2)}>Meet Bram</h2>
                    <p {...stylex.props(s.sub)}>Bram Oakes was a bus timetable planner until 2018. He now spends most days within a mile of his mother’s house in Whitby, on his knees, with a ruler. This is his first book.</p>
                  </div>
                  <Talks />
                </div>
              </Section>

              <Section>
                <div {...stylex.props(s.editions)}>
                  <h2 {...stylex.props(s.h2)}>Four ways to keep it</h2>
                  <Editions picked={picked} onPick={setPicked} onOrder={() => setOrdering(true)} />
                </div>
              </Section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <span>Published by Drystone Press, Leeds. ISBN 978‑1‑80000‑417‑3.</span>
                <nav aria-label="Footer" {...stylex.props(s.footLinks)}>
                  {['Press kit', 'Foreign rights', 'Reading groups'].map(link => (
                    <a key={link} href="#book-author-landing" {...stylex.props(s.footLink)}>
                      {link}
                    </a>
                  ))}
                </nav>
              </div>
            </footer>
          </LayoutContent>
        }
      />
      <Dialog isOpen={isOrdering} onOpenChange={() => setOrdering(false)} width={440} purpose="form">
        {isOrdering && <Order edition={edition} onClose={() => setOrdering(false)} />}
      </Dialog>
    </div>
  );
}
`;export{e as default};