var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tarn Fieldwatch, a product page for one watch.
 *
 * Frame: Layout height="fill". 60px header over one scrolling page. The top is
 * a gallery (thumbnails | stage) beside a 392px buy column that sticks; below
 * it are the measurements and the reviews. On phones the price and the Add
 * button move into the Layout footer.
 *
 * The watch is one studio photograph with its dial, case and strap traced, so
 * the stage, the thumbnails, the dial buttons, the bag and the review photos
 * all dye the same picture. Only the wrist view is drawn: it is a fit diagram,
 * to scale, and works out how much of your wrist each size covers.
 *
 * Interaction contract:
 *   dial, strap, size    repaint every view and change price and stock
 *   thumbnails, arrows   front, crown, strap, night, wrist
 *   Magnify              a loupe that follows the pointer, a finger, or arrows
 *   wrist view           a slider for your wrist says how much each size covers
 *   sold out size        Add becomes "Email me when it is back"
 *   rating bars          filter the reviews; click again to clear
 *
 * Responsive contract:
 *   >=1024px  thumbnails | stage | buy column
 *   <1024px   one column, thumbnails under the stage
 *   <720px    footer bar holds price and Add; breadcrumb is dropped
 *
 * Fixture policy: fixed stock, prices and reviews. No clock. Photographs ship
 * with the site under public/images.
 */

import {useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Heading} from '@astryxdesign/core/Text';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BellIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, HeartIcon, ShoppingBagIcon, StarIcon, XIcon, ZoomInIcon} from 'lucide-react';

// ============= PRODUCT =============

type WayId = 'loden' | 'tide' | 'slate' | 'ember';
type StrapId = 'sand' | 'navy' | 'black' | 'olive' | 'tan' | 'brown';
type SizeId = 36 | 39 | 42;
type ViewId = 'front' | 'crown' | 'strap' | 'night' | 'wrist';

interface Metal {
  hi: string;
  mid: string;
  lo: string;
  edge: string;
}

const TITANIUM: Metal = {hi: '#E4E1DC', mid: '#A8A39C', lo: '#716C66', edge: '#4E4A46'};
const BLACK: Metal = {hi: '#6B7178', mid: '#3A3F45', lo: '#212529', edge: '#15181B'};
const BRONZE: Metal = {hi: '#F0D3A8', mid: '#BC8F58', lo: '#7F5B33', edge: '#5B4023'};

interface Way {
  name: string;
  metal: Metal;
  metalName: string;
  dial: string;
  rim: string;
  ink: string;
  hand: string;
  strap: StrapId;
  stock: Record<SizeId, number>;
  /** What to dye on the photograph. Loden is the watch as it was shot. */
  dyes: Tint[];
}

const WAYS: Record<WayId, Way> = {
  loden: {name: 'Loden', metal: TITANIUM, metalName: 'titanium case', dial: '#3F3E30', rim: '#26261D', ink: '#E9F5D8', hand: '#E9F5D8', strap: 'tan', stock: {36: 12, 39: 9, 42: 3}, dyes: []},
  tide: {name: 'Tide', metal: TITANIUM, metalName: 'titanium case', dial: '#23425F', rim: '#142A3E', ink: '#E6F1F6', hand: '#E6F1F6', strap: 'navy', stock: {36: 0, 39: 21, 42: 16}, dyes: [{part: 'dial', hex: '#2C557C'}]},
  slate: {name: 'Slate', metal: BLACK, metalName: 'black case', dial: '#2A2F35', rim: '#16191C', ink: '#EEF0F1', hand: '#EEF0F1', strap: 'black', stock: {36: 7, 39: 4, 42: 0}, dyes: [{part: 'dial', hex: '#3E444B'}, {part: 'case', hex: '#33373C'}]},
  ember: {name: 'Ember', metal: BRONZE, metalName: 'bronze case', dial: '#8A3A24', rim: '#5A2114', ink: '#FCF1DF', hand: '#FCF1DF', strap: 'tan', stock: {36: 2, 39: 14, 42: 8}, dyes: [{part: 'dial', hex: '#A5482D'}, {part: 'case', hex: '#B98548'}]},
};

interface Strap {
  name: string;
  base: string;
  dark: string;
  thread: string;
  extra: number;
}

const STRAPS: Record<StrapId, Strap> = {
  tan: {name: 'Saddle leather', base: '#7C4A2D', dark: '#4C2A17', thread: '#D9B98C', extra: 0},
  sand: {name: 'Sand leather', base: '#B8956A', dark: '#7D6242', thread: '#EBDCC0', extra: 0},
  navy: {name: 'Navy leather', base: '#2F4664', dark: '#1B2B40', thread: '#8FA3BC', extra: 0},
  olive: {name: 'Olive leather', base: '#5C6238', dark: '#393D21', thread: '#B4B88C', extra: 0},
  black: {name: 'Black bridle leather', base: '#33353A', dark: '#1A1B1E', thread: '#7C8087', extra: 30},
  brown: {name: 'Oxblood bridle leather', base: '#6E2B2E', dark: '#421719', thread: '#C98F8A', extra: 30},
};

const WAY_IDS = Object.keys(WAYS) as WayId[];
const STRAP_IDS = Object.keys(STRAPS) as StrapId[];
const SIZES: {id: SizeId; lug: number}[] = [
  {id: 36, lug: 43},
  {id: 39, lug: 46},
  {id: 42, lug: 49.5},
];
const BASE_PRICE = 395;

const VIEWS: {id: ViewId; name: string}[] = [
  {id: 'front', name: 'Front'},
  {id: 'crown', name: 'Crown'},
  {id: 'strap', name: 'Strap'},
  {id: 'night', name: 'At night'},
  {id: 'wrist', name: 'On your wrist'},
];

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  dial: {luma: 86, d: 'M501 185 458 179 421 182 391 190 357 206 331 224 305 250 290 270 272 303 263 329 257 363 258 403 268 443 282 471 300 495 324 517 355 535 389 546 430 550 460 547 477 543 504 533 536 515 553 502 574 481 594 454 610 423 622 380 624 339 620 310 608 275 589 244 568 221 557 212 532 197z'},
  case: {luma: 89, d: 'M398 99 354 136 315 179 274 219 241 266 224 304 214 344 211 391 214 421 218 435 227 535 239 597 243 601 262 604 269 578 289 552 321 571 345 582 372 590 402 595 424 596 458 593 486 587 511 578 511 582 495 591 490 678 493 681 539 690 601 589 659 482 650 442 658 422 661 424 664 455 669 461 699 465 722 439 719 390 682 382 669 391 666 390 669 343 671 341 686 364 689 365 672 253 678 166 659 145 631 150 611 185 604 191 586 175 559 158 535 147 509 139 479 134 455 133 436 134 398 141 397 137 420 96zM603 518 587 542 562 555 559 554 600 517zM501 184 532 196 568 220 590 244 609 275 619 302 625 339 623 380 611 423 595 454 575 481 553 503 536 516 504 534 460 548 430 551 399 549 365 540 336 526 313 509 290 484 278 466 267 443 261 424 256 395 257 354 266 316 281 283 299 256 323 230 357 205 391 189 421 181 458 178z'},
  strap: {luma: 36, d: 'M275 574 265 597 265 601 300 630 399 664 480 683 486 682 488 637 487 622 379 600 301 572 277 572zM451 79 424 101 414 121 414 125 504 139 562 161 610 195 612 195 616 191 644 151 648 147 652 147 661 152 676 184 684 293 686 376 690 379 696 379 704 382 724 396 724 444 712 457 699 468 663 466 660 469 645 500 613 558 613 561 639 589 644 591 698 600 746 598 769 609 774 609 799 596 846 539 894 462 927 374 929 365 934 312 911 276 877 246 875 242 868 200 865 191 839 163 762 150 758 146 746 114 740 108 713 89 621 66 543 53 490 58z'},
} as const;

type PartId = keyof typeof OUTLINES;

/** One crop of one studio photograph: x and y are the point to center, zoom 1 is the whole frame. */
interface Shot {
  file: string;
  size: [number, number];
  x: number;
  y: number;
  zoom: number;
}

const lightness = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
};
const gray = (value: number) => \`rgb(\${Math.round(value)}, \${Math.round(value)}, \${Math.round(value)})\`;

/** Dyes one traced part. The first pass scales it lighter or darker, so shadows stay black; the second sets the hue and keeps every fold and highlight. */
interface Tint {
  part: PartId;
  hex: string;
}

function Dye({part, hex}: Tint) {
  const {d, luma} = OUTLINES[part];
  const target = lightness(hex);
  const isDarker = target < luma;
  const shift = isDarker ? gray(255 * Math.max(0.42, target / luma)) : gray(255 * Math.min(0.58, 1 - luma / target));
  return (
    <g fillRule="evenodd">
      <path d={d} fill={shift} style={{mixBlendMode: isDarker ? 'multiply' : 'color-dodge'}} />
      <path d={d} fill={hex} fillOpacity={0.88} style={{mixBlendMode: 'color'}} />
    </g>
  );
}

/**
 * Fills its nearest positioned ancestor with one shot and keeps the point of
 * interest centered at any shape. \`dyes\` recolor traced parts, and children are
 * drawn over the photograph in its own pixels.
 */
function Photo({shot, dyes = [], alt = '', isMasked = false, children}: {shot: Shot; dyes?: Tint[]; alt?: string; isMasked?: boolean; children?: ReactNode}) {
  const [w, h] = shot.size;
  const wide = \`(max(100cqw, 100cqh * \${w / h}) * \${shot.zoom})\`;
  const tall = \`(max(100cqh, 100cqw * \${h / w}) * \${shot.zoom})\`;
  const plate = {
    width: \`calc\${wide}\`,
    height: \`calc\${tall}\`,
    left: \`clamp(100cqw - \${wide}, 50cqw - \${wide} * \${shot.x}, 0px)\`,
    top: \`clamp(100cqh - \${tall}, 50cqh - \${tall} * \${shot.y}, 0px)\`,
  };
  return (
    <span {...stylex.props(ph.frame)}>
      <span {...stylex.props(ph.plate)} style={plate}>
        <img src={\`\${import.meta.env.BASE_URL}images/\${shot.file}.webp\`} alt={alt} decoding="async" draggable={false} {...stylex.props(ph.image, isMasked && ph.dialOnly)} />
        {(dyes.length > 0 || children) && (
          <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden="true" {...stylex.props(ph.over)}>
            {dyes.map(tint => (
              <Dye key={tint.part} {...tint} />
            ))}
            {children}
          </svg>
        )}
      </span>
    </span>
  );
}

const ph = stylex.create({
  frame: {position: 'absolute', inset: 0, display: 'block', overflow: 'hidden', borderRadius: 'inherit', containerType: 'size'},
  /** Set --zoom on a hovered ancestor to lean in. */
  plate: {position: 'absolute', display: 'block', isolation: 'isolate', transform: 'scale(var(--zoom, 1))', transitionProperty: 'transform', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)'},
  image: {display: 'block', width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover'},
  dialOnly: {clipPath: 'polygon(39.3% 26.7%, 47.5% 26.2%, 54.6% 31.2%, 58.7% 40.5%, 58.5% 51.9%, 54.1% 62.0%, 46.7% 68.3%, 38.2% 68.7%, 31.1% 63.3%, 27.2% 54.0%, 27.6% 42.6%, 32.0% 32.7%)'},
  over: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
});

// ============= THE WATCH =============

const WATCH = {file: 'catalog/ecom-fieldwatch', size: [1024, 768] as [number, number]};

const SHOTS: Record<Exclude<ViewId, 'wrist'>, Shot> = {
  front: {...WATCH, x: 0.545, y: 0.46, zoom: 1.12},
  crown: {...WATCH, x: 0.645, y: 0.49, zoom: 2.1},
  strap: {...WATCH, x: 0.79, y: 0.42, zoom: 1.9},
  night: {...WATCH, x: 0.44, y: 0.47, zoom: 1.5},
};

const dyesOf = (wayId: WayId, strapId: StrapId): Tint[] => (strapId === 'tan' ? WAYS[wayId].dyes : [...WAYS[wayId].dyes, {part: 'strap', hex: STRAPS[strapId].base}]);

/** The photograph with the lights off: everything drops to near black but the lume, which was already the brightest thing on the dial. */
function NightPhoto({shot, alt = ''}: {shot: Shot; alt?: string}) {
  return (
    <span {...stylex.props(night.room)}>
      <Photo shot={shot} alt={alt} />
      <span {...stylex.props(night.dark)} />
      <span {...stylex.props(night.glow, night.halo)}>
        <Photo shot={shot} isMasked />
      </span>
      <span {...stylex.props(night.glow)}>
        <Photo shot={shot} isMasked />
      </span>
    </span>
  );
}

const night = stylex.create({
  room: {position: 'absolute', inset: 0, display: 'block', isolation: 'isolate', overflow: 'hidden', borderRadius: 'inherit', backgroundColor: '#050807'},
  dark: {position: 'absolute', inset: 0, backgroundColor: 'rgba(4, 9, 8, 0.8)'},
  glow: {position: 'absolute', inset: 0, mixBlendMode: 'screen', filter: 'brightness(0.68) contrast(4.6) saturate(1.1) hue-rotate(28deg)'},
  halo: {filter: 'brightness(0.68) contrast(4.6) saturate(1.8) hue-rotate(28deg) blur(7px)', opacity: 0.8},
});

/** The fit diagram is drawn around 0,0 with a case radius of 100, so 1 unit is 0.195 mm at 39 mm. */

function polar(radius: number, degrees: number) {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [Math.round(radius * Math.cos(a) * 100) / 100, Math.round(radius * Math.sin(a) * 100) / 100] as const;
}

const range = (n: number) => Array.from({length: n}, (_, i) => i);

function StrapHalf({strap, isTail = false}: {strap: Strap; isTail?: boolean}) {
  return (
    <g transform={isTail ? 'scale(1 -1)' : undefined}>
      <path d="M-49 -88 L-46 -280 H46 L49 -88z" fill={strap.base} />
      <path d="M49 -88 L46 -280 H38 L41 -88z M-49 -88 L-46 -280 H-42 L-45 -88z" fill={strap.dark} opacity="0.5" />
      <path d="M-30 -120 q8 -30 2 -60 M22 -130 q-6 -40 4 -90 M-4 -140 q6 -30 0 -80" fill="none" stroke={strap.dark} strokeWidth="1" opacity="0.35" />
      <path d="M-40 -92 L-37.5 -280 M40 -92 L37.5 -280" stroke={strap.thread} strokeWidth="2.2" strokeDasharray="7 4" strokeLinecap="round" />
      <path d="M-49 -88 L-48.4 -126 H48.4 L49 -88z" fill="#000000" opacity="0.2" />
      {isTail && range(5).map(i => <ellipse key={i} cx="0" cy={-150 - i * 24} rx="3.4" ry="4.4" fill={strap.dark} />)}
    </g>
  );
}

function CaseBody({metal, id}: {metal: Metal; id: string}) {
  return (
    <g>
      <defs>
        <linearGradient id={\`\${id}-m\`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.hi} />
          <stop offset="0.45" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.lo} />
        </linearGradient>
        <linearGradient id={\`\${id}-r\`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.lo} />
          <stop offset="0.55" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.hi} />
        </linearGradient>
      </defs>
      {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => (
        <path key={\`\${x}\${y}\`} transform={\`scale(\${x} \${y})\`} d="M44 -84 L49 -119 Q50 -125 56 -125 L62 -124 Q67 -123 69 -117 L82 -58z" fill={\`url(#\${id}-m)\`} stroke={metal.edge} strokeWidth="0.8" />
      ))}
    </g>
  );
}

function Crown({metal}: {metal: Metal}) {
  return (
    <g>
      <rect x="96" y="-7" width="8" height="14" fill={metal.lo} />
      <rect x="102" y="-14" width="17" height="28" rx="3.5" fill={metal.mid} />
      <rect x="102" y="-14" width="17" height="9" rx="3.5" fill={metal.hi} />
      <path d="M103 -8 h15 M103 -3.5 h15 M103 1 h15 M103 5.5 h15 M103 10 h15" stroke={metal.edge} strokeWidth="1.3" opacity="0.7" />
    </g>
  );
}

const HOUR_AT = 304.5;
const MINUTE_AT = 54;

function WatchFront({way, strap, isTicking = false}: {way: Way; strap: Strap; isTicking?: boolean}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const {metal, ink} = way;
  return (
    <g>
      <g>
        <StrapHalf strap={strap} />
        <StrapHalf strap={strap} isTail />
        <CaseBody metal={metal} id={id} />
        <Crown metal={metal} />
        <circle r="100" fill={\`url(#\${id}-m)\`} stroke={metal.edge} strokeWidth="0.8" />
        <circle r="95.5" fill="none" stroke={metal.hi} strokeWidth="1" opacity="0.7" />
        <circle r="93" fill={\`url(#\${id}-r)\`} />
        <circle r="87" fill={metal.edge} />
      </g>
      <circle r="85" fill={way.rim} />
      <circle r="79" fill={way.dial} />
      <g stroke={way.ink} opacity="0.75">
        {range(60).map(i => {
          const [x1, y1] = polar(83.5, i * 6);
          const [x2, y2] = polar(i % 5 === 0 ? 77 : 79.5, i * 6);
          return <path key={i} d={\`M\${x1} \${y1} L\${x2} \${y2}\`} strokeWidth={i % 5 === 0 ? 1.8 : 0.8} />;
        })}
      </g>
      <g fill={ink}>
        <path d="M-5.5 -74 h11 l-5.5 10.5z" />
        {range(11).map(i => {
          const [x, y] = polar(72, (i + 1) * 30);
          return <circle key={i} cx={x} cy={y} r="2.6" />;
        })}
        {range(12).map(i => {
          const [x, y] = polar(57.5, (i + 1) * 30);
          return (
            <text key={i} x={x} y={y + 5.8} textAnchor="middle" fontSize="16.5" fontWeight="600" letterSpacing="-0.4" fontFamily="var(--font-family-body)">
              {i + 1}
            </text>
          );
        })}
      </g>
      <g fill={way.ink} opacity="0.75" fontFamily="var(--font-family-body)" textAnchor="middle">
        <circle r="44.5" fill="none" stroke={way.ink} strokeWidth="0.5" opacity="0.5" />
        {range(12).map(i => {
          const [x, y] = polar(38.5, (i + 1) * 30);
          return (
            <text key={i} x={x} y={y + 2} fontSize="5.6">
              {i + 13}
            </text>
          );
        })}
        <text y="-19" fontSize="8.4" fontWeight="700" letterSpacing="1.4">
          TARN
        </text>
        <text y="21" fontSize="4.2" letterSpacing="0.6">
          AUTOMATIC
        </text>
        <text y="27.5" fontSize="4.2" letterSpacing="0.6">
          100 M
        </text>
      </g>
      <g>
        <g transform={\`rotate(\${HOUR_AT})\`}>
          <path d="M-1.6 9 L-1.6 -14 L-4.4 -22 L-3 -42 L0 -49 L3 -42 L4.4 -22 L1.6 -14 L1.6 9z" fill={ink} stroke={way.rim} strokeWidth="0.9" />
        </g>
        <g transform={\`rotate(\${MINUTE_AT})\`}>
          <path d="M-1.6 11 L-1.6 -16 L-3.4 -26 L-2.4 -66 L0 -74 L2.4 -66 L3.4 -26 L1.6 -16 L1.6 11z" fill={ink} stroke={way.rim} strokeWidth="0.9" />
        </g>
      </g>
      <g>
        <g {...stylex.props(s.second, isTicking && s.ticking)}>
          <path d="M-0.8 22 L-0.5 -76 H0.5 L0.8 22z" fill={way.hand} />
          <circle cy="17" r="3.6" fill={way.hand} />
          <circle r="4.6" fill={way.hand} />
        </g>
        <circle r="1.8" fill={way.rim} />
        <path d="M-72 -46 A86 86 0 0 1 -20 -83 L46 70 A84 84 0 0 1 10 83z" fill="#FFFFFF" opacity="0.055" />
      </g>
    </g>
  );
}

/** Flat width of a wrist from its girth, in mm. Measured on an oval 1.4 : 1. */
const wristWidth = (girth: number) => girth * 0.365;

function verdict(girth: number, size: SizeId) {
  const lug = SIZES.find(x => x.id === size)?.lug ?? 46;
  const share = Math.round((lug / wristWidth(girth)) * 100);
  if (share < 66) return {share, text: 'wears small'};
  if (share <= 82) return {share, text: 'a good fit'};
  if (share <= 92) return {share, text: 'wears large'};
  return {share, text: 'too big, the lugs reach the edge'};
}

const UNITS_PER_MM = 200 / 39;

function WatchOnWrist({way, strap, size, girth, isTicking}: {way: Way; strap: Strap; size: SizeId; girth: number; isTicking: boolean}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const half = (wristWidth(girth) * UNITS_PER_MM) / 2;
  return (
    <g transform="scale(0.82) translate(0 -18)">
      <path d={\`M-420 \${-half * 1.18} C-200 \${-half * 1.02} -90 \${-half} 0 \${-half} C100 \${-half} 170 \${-half * 1.04} 420 \${-half * 1.34} V\${half * 1.4} C170 \${half * 1.06} 100 \${half} 0 \${half} C-90 \${half} -200 \${half * 1.02} -420 \${half * 1.18}z\`} fill="var(--arm)" />
      <path d={\`M-420 \${half * 1.18} C-200 \${half * 1.02} -90 \${half} 0 \${half} C100 \${half} 170 \${half * 1.06} 420 \${half * 1.4} V\${half * 1.05} C170 \${half * 0.76} 90 \${half * 0.74} 0 \${half * 0.74} C-90 \${half * 0.74} -200 \${half * 0.78} -420 \${half * 0.9}z\`} fill="var(--arm-shade)" />
      <clipPath id={\`\${id}-w\`}>
        <rect x="-300" y={-half - 5} width="600" height={half * 2 + 10} rx="22" />
      </clipPath>
      <g transform={\`scale(\${size / 39})\`}>
        <ellipse cx="8" cy="10" rx="106" ry="106" fill="#000000" opacity="0.16" />
      </g>
      <g clipPath={\`url(#\${id}-w)\`}>
        <g transform={\`scale(\${size / 39})\`}>
          <StrapHalf strap={strap} />
          <StrapHalf strap={strap} isTail />
        </g>
      </g>
      <g transform={\`scale(\${size / 39})\`}>
        <clipPath id={\`\${id}-b\`}>
          <circle r="130" />
        </clipPath>
        <g clipPath={\`url(#\${id}-b)\`}>
          <WatchFront way={way} strap={strap} isTicking={isTicking} />
        </g>
      </g>
    </g>
  );
}

function View({view, wayId, strapId, size, girth = 170, isTicking = false}: {view: ViewId; wayId: WayId; strapId: StrapId; size: SizeId; girth?: number; isTicking?: boolean}) {
  if (view === 'wrist') {
    return (
      <svg viewBox="-190 -190 380 380" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{display: 'block'}}>
        <WatchOnWrist way={WAYS[wayId]} strap={STRAPS[strapId]} size={size} girth={girth} isTicking={isTicking} />
      </svg>
    );
  }
  const shot = SHOTS[view];
  if (view === 'night') return <NightPhoto shot={shot} alt="The dial glowing in the dark" />;
  // Larger cases fill more of the frame.
  const sized = view === 'front' ? {...shot, zoom: shot.zoom * (size / 39)} : shot;
  return <Photo shot={sized} dyes={dyesOf(wayId, strapId)} alt={\`\${WAYS[wayId].name} dial, \${WAYS[wayId].metalName}, \${STRAPS[strapId].name.toLowerCase()}\`} />;
}

// ============= REVIEWS =============

interface Review {
  id: string;
  who: string;
  stars: 1 | 2 | 3 | 4 | 5;
  title: string;
  text: string;
  size: SizeId;
  wayId: WayId;
  strapId: StrapId;
  worn: string;
  helpful: number;
  scene?: SceneId;
}

type SceneId = 'desk' | 'trail' | 'boat' | 'night';

const STAR_COUNTS: Record<number, number> = {5: 301, 4: 78, 3: 21, 2: 8, 1: 4};
const REVIEW_TOTAL = 412;
const REVIEW_MEAN = 4.6;
/** Where owners put it, from 0 (wears small) to 100 (wears large). */
const FIT_MEAN = 46;

const REVIEWS: Review[] = [
  {id: 'r1', who: 'Ingrid Solheim', stars: 5, title: 'Reads at a glance, even at 5 am', text: 'I work boats, so I check the time in the dark and in spray. The numerals are big and the lume is still going when I come off shift. The strap dries over lunch.', size: 39, wayId: 'loden', strapId: 'olive', worn: '8 months', helpful: 64, scene: 'boat'},
  {id: 'r2', who: 'Marcus Oyelaran', stars: 5, title: 'The 36 is the right size for me', text: 'My wrist is 160 mm and most field watches look like a wall clock on it. This one sits flat and goes under a shirt cuff.', size: 36, wayId: 'ember', strapId: 'tan', worn: '3 months', helpful: 41, scene: 'desk'},
  {id: 'r3', who: 'Hana Kobayashi', stars: 4, title: 'Great watch, stiff leather', text: 'The leather strap took about three weeks to bend properly. After that, no complaints. It gains four seconds a day on me.', size: 39, wayId: 'slate', strapId: 'brown', worn: '5 months', helpful: 29, scene: 'trail'},
  {id: 'r4', who: 'Peter Lindqvist', stars: 5, title: 'Serviced it myself', text: 'The back comes off with a normal key and Tarn posts the parts list. That is why I bought it.', size: 42, wayId: 'slate', strapId: 'black', worn: '1 year', helpful: 52, scene: 'night'},
  {id: 'r5', who: 'Amara Nwosu', stars: 3, title: 'Lovely, but the crown is small', text: 'I set the time with gloves on at work and the crown is hard to grab. Everything else is as described.', size: 39, wayId: 'tide', strapId: 'navy', worn: '2 months', helpful: 17},
  {id: 'r6', who: 'Tomás Rey', stars: 4, title: 'Bronze changes quickly', text: 'Mine went from gold to brown in a month by the sea. I like it. If you want it shiny, buy the titanium.', size: 42, wayId: 'ember', strapId: 'sand', worn: '6 months', helpful: 22},
  {id: 'r7', who: 'Ella Whitcombe', stars: 2, title: 'Too large for me at 42', text: 'I should have used the wrist slider first. Sent it back, and the exchange took nine days.', size: 42, wayId: 'loden', strapId: 'sand', worn: '1 week', helpful: 11},
];

/** How each owner framed their picture. */
const SCENES: Record<SceneId, {alt: string; shot: Shot}> = {
  boat: {alt: 'with the dial up close', shot: {...WATCH, x: 0.43, y: 0.44, zoom: 1.75}},
  desk: {alt: 'with its strap rolled up behind it', shot: {...WATCH, x: 0.55, y: 0.5, zoom: 1}},
  trail: {alt: 'from the crown side', shot: {...WATCH, x: 0.68, y: 0.5, zoom: 1.7}},
  night: {alt: 'glowing in the dark', shot: {...WATCH, x: 0.43, y: 0.47, zoom: 1.7}},
};

function ReviewPhoto({review}: {review: Review}) {
  if (!review.scene) return null;
  const scene = SCENES[review.scene];
  const alt = \`\${review.who}'s watch \${scene.alt}\`;
  if (review.scene === 'night') return <NightPhoto shot={scene.shot} alt={alt} />;
  return <Photo shot={scene.shot} dyes={dyesOf(review.wayId, review.strapId)} alt={alt} />;
}

const SPECS: [string, string][] = [
  ['Movement', 'Automatic, 26 jewels, 28,800 beats an hour'],
  ['Power', '68 hours from a full wind'],
  ['Accuracy', 'Within 6 seconds a day, set in five positions'],
  ['Crystal', 'Domed sapphire, coated on the inside'],
  ['Thickness', '11.4 mm with the crystal'],
  ['Lug width', '20 mm on every size'],
  ['Water', '100 metres, screw-down crown'],
  ['Weight', '71 g on leather'],
];

const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

// ============= STYLES =============

const VARS = {
  '--tarn': 'light-dark(#23566A, #8FC9DD)',
  '--tarn-on': 'light-dark(#FFFFFF, #0B2129)',
  '--stage': 'light-dark(#E7ECEC, #2B3033)',
  '--arm': 'light-dark(#C99B78, #A37858)',
  '--arm-shade': 'light-dark(#B58663, #8B6245)',
  '--star': 'light-dark(#C98A00, #F2C14E)',
  '--page': 'light-dark(#FFFFFF, #18191B)',
} as CSSProperties;

const NARROW = '@media (max-width: 1023px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const sweep = stylex.keyframes({
  from: {transform: 'rotate(216deg)'},
  to: {transform: 'rotate(576deg)'},
});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  second: {transform: 'rotate(216deg)'},
  ticking: {animationName: {default: sweep, [CALM]: 'none'}, animationDuration: '60s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', gap: {default: 20, [PHONE]: 4}, width: '100%', height: 60},
  brand: {fontFamily: 'var(--font-family-heading)', fontSize: '1.125rem', fontWeight: 700, letterSpacing: '0.14em'},
  crumbs: {display: {default: 'block', [PHONE]: 'none'}, minWidth: 0},
  push: {flexGrow: 1},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--tarn)', color: 'var(--tarn-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  page: {maxWidth: 1376, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 24, [PHONE]: 12}, paddingBottom: 80},
  top: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 392px', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 48, rowGap: 28, alignItems: 'start'},

  gallery: {display: 'flex', flexDirection: {default: 'row', [NARROW]: 'column-reverse'}, gap: {default: 14, [PHONE]: 10}},
  thumbs: {display: 'flex', flexDirection: {default: 'column', [NARROW]: 'row'}, gap: {default: 10, [PHONE]: 8}, flexShrink: 0},
  thumb: {position: 'relative', width: {default: 76, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, flexBasis: {default: 'auto', [PHONE]: 0}, aspectRatio: '1 / 1', padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'pointer', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 2},
  thumbOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 4px var(--color-text-primary)'},
  stage: {position: 'relative', flexGrow: 1, minWidth: 0, height: {default: 'min(740px, calc(100dvh - 160px))', [NARROW]: '560px', [PHONE]: '112vw'}, minHeight: {default: 520, [NARROW]: 0}, maxHeight: {default: 'none', [PHONE]: 440}, borderRadius: {default: 24, [PHONE]: 18}, overflow: 'hidden', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 2},
  stageZoom: {cursor: 'none', touchAction: 'none'},
  stageTop: {position: 'absolute', top: 16, insetInlineStart: 16, insetInlineEnd: 16, display: 'flex', justifyContent: 'flex-end', gap: 8, pointerEvents: 'none'},
  live: {pointerEvents: 'auto', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-popover)'},
  arrows: {position: 'absolute', bottom: 16, insetInlineEnd: 16, display: 'flex', gap: 2, padding: 2, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-popover)'},
  loupe: (left: string, top: string) => ({left, top}),
  loupeBase: {position: 'absolute', width: 232, height: 232, marginLeft: -116, marginTop: -116, borderRadius: 116, overflow: 'hidden', pointerEvents: 'none', backgroundColor: 'var(--stage)', boxShadow: '0 0 0 5px var(--color-background-popover), 0 12px 36px rgba(0, 0, 0, 0.34)'},
  lens: (left: string, top: string, width: string, height: string) => ({position: 'absolute', left, top, width, height}),
  wristCard: {position: 'absolute', bottom: 16, insetInlineStart: 16, width: 'min(420px, calc(100% - 132px))', padding: 14, borderRadius: 16, backgroundColor: 'var(--color-background-popover)', boxShadow: 'var(--shadow-med)'},
  wristRow: {display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'},

  buy: {position: {default: 'sticky', [NARROW]: 'static'}, top: 24, display: 'flex', flexDirection: 'column', gap: 22},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2rem', [PHONE]: '1.75rem'}, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.02em'},
  priceRow: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 8},
  price: {fontSize: '1.25rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  rateLink: {display: 'inline-flex', alignItems: 'center', gap: 5, padding: 0, minHeight: 28, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', cursor: 'pointer', borderRadius: 6, outline: RING, outlineOffset: 2, textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}}},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  group: {display: 'flex', flexDirection: 'column', gap: 10},
  legend: {display: 'flex', justifyContent: 'space-between', gap: 10},
  dials: {display: 'flex', gap: 10},
  dial: {position: 'relative', width: 64, height: 64, padding: 0, borderWidth: 0, borderRadius: 32, overflow: 'hidden', cursor: 'pointer', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 6},
  round: {boxShadow: '0 0 0 3px var(--page), 0 0 0 5px var(--color-text-primary)'},
  straps: {display: 'flex', gap: 10},
  strap: {position: 'relative', width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 12, overflow: 'hidden', cursor: 'pointer', outline: RING, outlineOffset: 6},
  sizes: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8},
  size: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6, height: 92, paddingBlock: 10, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-secondary)'}}, borderRadius: 14, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', cursor: 'pointer', outline: RING, outlineOffset: 2},
  sizeOn: {borderColor: 'var(--color-text-primary)', boxShadow: 'inset 0 0 0 1px var(--color-text-primary)'},
  sizeOut: {color: 'var(--color-text-secondary)', borderStyle: 'dashed'},
  textLink: {padding: 0, minHeight: 24, borderWidth: 0, backgroundColor: 'transparent', color: 'var(--tarn)', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', borderRadius: 6, outline: RING, outlineOffset: 2, textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}}},
  stock: {display: 'flex', alignItems: 'center', gap: 8},
  dot: (color: string) => ({width: 8, height: 8, borderRadius: 4, backgroundColor: color, flexShrink: 0}),
  folds: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 14},

  section: {marginTop: {default: 72, [PHONE]: 48}, scrollMarginTop: 24},
  specs: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [NARROW]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 32, [PHONE]: 16}, rowGap: 24, margin: 0, marginTop: 20},
  spec: {margin: 0, marginTop: 2, fontSize: '0.9375rem', lineHeight: '22px'},

  reviews: {display: 'grid', gridTemplateColumns: {default: '320px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 32, marginTop: 20, alignItems: 'start'},
  mean: {display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14},
  meanBig: {fontSize: '3rem', lineHeight: 1, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  bandRow: {display: 'grid', gridTemplateColumns: '14px 1fr 34px', alignItems: 'center', gap: 12, width: '100%', height: 32, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 8, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, fontVariantNumeric: 'tabular-nums'},
  bandOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  track: {height: 8, borderRadius: 4, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  fill: (width: string) => ({display: 'block', width, height: '100%', borderRadius: 4, backgroundColor: 'var(--star)'}),
  fit: {marginTop: 28},
  fitTrack: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 3, marginTop: 14, marginBottom: 8},
  fitCell: {height: 6, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'},
  fitPin: (left: string) => ({position: 'absolute', top: -5, left, width: 16, height: 16, marginLeft: -8, borderRadius: 8, backgroundColor: 'var(--tarn)', boxShadow: '0 0 0 3px var(--page)'}),
  photos: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: {default: 12, [PHONE]: 8}, marginBottom: 12},
  photo: {position: 'relative', aspectRatio: '1 / 1', padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'zoom-in', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 2},
  review: {paddingBlock: 22, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8},
  reviewTitle: {fontSize: '1.0625rem', fontWeight: 600, lineHeight: '24px'},
  meta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, color: 'var(--color-text-secondary)'},
  verified: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--color-text-success)'},
  stars: {display: 'inline-flex', gap: 2, color: 'var(--star)'},

  footer: {display: 'flex', alignItems: 'center', gap: 14, width: '100%', paddingBlock: 10},
  bag: {display: 'flex', flexDirection: 'column', height: '100%'},
  bagList: {flexGrow: 1, overflowY: 'auto', paddingInline: 20},
  bagRow: {display: 'flex', gap: 14, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  bagArt: {position: 'relative', width: 92, height: 92, borderRadius: 12, overflow: 'hidden', flexShrink: 0},
  bagFoot: {padding: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 14},
  light: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.4fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  lightArt: {position: 'relative', aspectRatio: '1 / 1'},
  lightText: {padding: 24, display: 'flex', flexDirection: 'column', gap: 10},
});

// ============= PIECES =============

function Stars({value, size = 14}: {value: number; size?: number}) {
  return (
    <span role="img" aria-label={\`\${value} out of 5\`} {...stylex.props(s.stars)}>
      {range(5).map(i => (
        <StarIcon key={i} size={size} fill={i < Math.round(value) ? 'currentColor' : 'none'} strokeWidth={1.6} />
      ))}
    </span>
  );
}

const FACE: Shot = {...WATCH, x: 0.43, y: 0.47, zoom: 1.75};
const LEATHER: Shot = {...WATCH, x: 0.715, y: 0.37, zoom: 7};

const ZOOM = 2;

function Stage({view, wayId, strapId, size, girth, isZoomed, onZoom, children}: {view: ViewId; wayId: WayId; strapId: StrapId; size: SizeId; girth: number; isZoomed: boolean; onZoom: (isOn: boolean) => void; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({x: 0.5, y: 0.42, w: 700, h: 700});

  function place(x: number, y: number) {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setSpot({x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), w: box.width, h: box.height});
  }

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (!isZoomed) return;
    const box = event.currentTarget.getBoundingClientRect();
    place((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  }

  function nudge(event: KeyboardEvent<HTMLDivElement>) {
    if (!isZoomed || event.target !== event.currentTarget) return;
    const by = {ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05]}[event.key];
    if (event.key === 'Escape') onZoom(false);
    if (!by) return;
    event.preventDefault();
    place(spot.x + by[0], spot.y + by[1]);
  }

  const left = \`\${spot.x * 100}%\`;
  const top = \`\${spot.y * 100}%\`;
  const lensLeft = \`\${116 - spot.x * spot.w * ZOOM}px\`;
  const lensTop = \`\${116 - spot.y * spot.h * ZOOM}px\`;
  const lensWidth = \`\${spot.w * ZOOM}px\`;
  const lensHeight = \`\${spot.h * ZOOM}px\`;

  return (
    <div ref={ref} role="group" tabIndex={0} aria-label={\`\${VIEWS.find(v => v.id === view)?.name} view of the watch\`} onPointerMove={follow} onPointerDown={follow} onKeyDown={nudge} {...stylex.props(s.stage, isZoomed && s.stageZoom)}>
      <View view={view} wayId={wayId} strapId={strapId} size={size} girth={girth} isTicking />
      {isZoomed && (
        <div {...stylex.props(s.loupeBase, s.loupe(left, top))}>
          <div {...stylex.props(s.lens(lensLeft, lensTop, lensWidth, lensHeight))}>
            <View view={view} wayId={wayId} strapId={strapId} size={size} girth={girth} isTicking />
          </div>
        </div>
      )}
      <div {...stylex.props(s.stageTop)}>
        <div {...stylex.props(s.live)}>
          <Button
            label="Magnify"
            variant={isZoomed ? 'primary' : 'secondary'}
            elevation="low"
            aria-pressed={isZoomed}
            icon={<Icon icon={isZoomed ? XIcon : ZoomInIcon} size="sm" color="inherit" />}
            onClick={() => {
              place(0.5, 0.42);
              onZoom(!isZoomed);
            }}
          >
            {isZoomed ? 'Done' : 'Magnify'}
          </Button>
        </div>
      </div>
      {children}
    </div>
  );
}

// ============= PAGE =============

interface BagLine {
  wayId: WayId;
  strapId: StrapId;
  size: SizeId;
  qty: number;
}

function ProductPage() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const toast = useToast();
  const reviewsRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const [wayId, setWayId] = useState<WayId>('loden');
  const [strapId, setStrapId] = useState<StrapId>('tan');
  const [size, setSize] = useState<SizeId>(39);
  const [view, setView] = useState<ViewId>('front');
  const [girth, setGirth] = useState(170);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [notify, setNotify] = useState<string[]>([]);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [band, setBand] = useState<number | null>(null);
  const [voted, setVoted] = useState<string[]>([]);
  const [photoId, setPhotoId] = useState<string | null>(null);

  const way = WAYS[wayId];
  const strap = STRAPS[strapId];
  const price = BASE_PRICE + strap.extra;
  const left = way.stock[size];
  const key = \`\${wayId}-\${size}\`;
  const isWaiting = notify.includes(key);
  const bagCount = bag.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = bag.reduce((sum, line) => sum + line.qty * (BASE_PRICE + STRAPS[line.strapId].extra), 0);
  const fit = verdict(girth, size);
  const viewAt = VIEWS.findIndex(v => v.id === view);
  const listed = band === null ? REVIEWS : REVIEWS.filter(r => r.stars === band);
  const withPhotos = REVIEWS.filter(r => r.scene);
  const photo = REVIEWS.find(r => r.id === photoId) ?? null;

  function chooseWay(id: WayId) {
    // Changing the dial brings its own strap, unless you had picked another.
    if (strapId === way.strap) setStrapId(WAYS[id].strap);
    setWayId(id);
  }

  function turn(by: number) {
    setView(VIEWS[(viewAt + by + VIEWS.length) % VIEWS.length].id);
  }

  function add() {
    if (left === 0) {
      setNotify(prev => (isWaiting ? prev.filter(k => k !== key) : [...prev, key]));
      toast({body: isWaiting ? 'We will not email you about this one' : \`We will email you when \${way.name} \${size} mm is back\`, uniqueID: 'bag', collisionBehavior: 'overwrite'});
      return;
    }
    setBag(prev => {
      const hit = prev.find(l => l.wayId === wayId && l.strapId === strapId && l.size === size);
      return hit ? prev.map(l => (l === hit ? {...l, qty: Math.min(left, l.qty + 1)} : l)) : [...prev, {wayId, strapId, size, qty: 1}];
    });
    setIsBagOpen(true);
  }

  const addLabel = left > 0 ? \`Add to bag\` : isWaiting ? 'We will email you' : 'Email me when it is back';
  const addButton = (
    <Button label={addLabel} variant={isWaiting && left === 0 ? 'secondary' : 'primary'} size="lg" width="100%" icon={left === 0 ? <Icon icon={isWaiting ? CheckIcon : BellIcon} size="sm" color="inherit" /> : undefined} onClick={add} />
  );
  const stockColor = left === 0 ? 'var(--color-error)' : left <= 4 ? 'var(--color-warning)' : 'var(--color-success)';
  const stockText = left === 0 ? \`\${way.name} in \${size} mm is sold out. More in six weeks.\` : left <= 4 ? \`\${left} left in this size\` : 'In stock, ships tomorrow';

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <span {...stylex.props(s.brand)}>TARN</span>
              <div {...stylex.props(s.crumbs)}>
                <Breadcrumbs>
                  <BreadcrumbItem href="#watches">Watches</BreadcrumbItem>
                  <BreadcrumbItem href="#field">Field</BreadcrumbItem>
                  <BreadcrumbItem isCurrent>Fieldwatch</BreadcrumbItem>
                </Breadcrumbs>
              </div>
              <div {...stylex.props(s.push)} />
              <Button label={isSaved ? 'Saved' : 'Save'} variant="ghost" size="lg" isIconOnly={isPhone} aria-pressed={isSaved} icon={<HeartIcon size={16} fill={isSaved ? 'var(--tarn)' : 'none'} color={isSaved ? 'var(--tarn)' : 'currentColor'} />} onClick={() => setIsSaved(v => !v)} />
              <Button label={\`Bag, \${bagCount}\`} variant="ghost" size="lg" icon={<Icon icon={ShoppingBagIcon} size="sm" />} endContent={<span {...stylex.props(s.count)}>{bagCount}</span>} onClick={() => setIsBagOpen(true)}>
                {isPhone ? '' : 'Bag'}
              </Button>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div ref={topRef} {...stylex.props(s.top)}>
                <div {...stylex.props(s.gallery)}>
                  <div {...stylex.props(s.thumbs)} role="group" aria-label="Views">
                    {VIEWS.map(v => {
                      const isOn = v.id === view;
                      return (
                        <button key={v.id} type="button" aria-label={v.name} aria-pressed={isOn} title={v.name} onClick={() => setView(v.id)} {...stylex.props(s.thumb, isOn && s.thumbOn)}>
                          <View view={v.id} wayId={wayId} strapId={strapId} size={size} girth={girth} />
                        </button>
                      );
                    })}
                  </div>
                  <Stage view={view} wayId={wayId} strapId={strapId} size={size} girth={girth} isZoomed={isZoomed} onZoom={setIsZoomed}>
                    {view === 'wrist' && !isZoomed && (
                      <div {...stylex.props(s.wristCard)}>
                        <div {...stylex.props(s.wristRow)}>
                          <span {...stylex.props(s.strong, s.num)}>Your wrist, {girth} mm</span>
                          <span role="status" {...stylex.props(s.num)}>
                            {size} mm {fit.text}
                          </span>
                        </div>
                        <Slider label="Distance around your wrist" isLabelHidden min={140} max={210} step={5} value={girth} onChange={setGirth} valueDisplay="none" formatValue={v => \`\${v} mm\`} />
                      </div>
                    )}
                    {!isZoomed && (
                      <div {...stylex.props(s.arrows)}>
                        <IconButton label="Previous view" variant="secondary" elevation="low" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => turn(-1)} />
                        <IconButton label="Next view" variant="secondary" elevation="low" icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => turn(1)} />
                      </div>
                    )}
                  </Stage>
                </div>

                <div {...stylex.props(s.buy)}>
                  <div>
                    <h1 {...stylex.props(s.title)}>Tarn Fieldwatch</h1>
                    <div {...stylex.props(s.priceRow)}>
                      <span {...stylex.props(s.price)}>{money(price)}</span>
                      <button type="button" onClick={() => reviewsRef.current?.scrollIntoView({behavior: 'smooth'})} {...stylex.props(s.rateLink)}>
                        <Stars value={REVIEW_MEAN} />
                        <span {...stylex.props(s.num)}>
                          {REVIEW_MEAN}, {REVIEW_TOTAL} reviews
                        </span>
                      </button>
                    </div>
                  </div>
                  <p {...stylex.props(s.prose)}>A mechanical watch you can read in the rain. It winds itself as you walk and runs for 68 hours on the bedside table.</p>

                  <div {...stylex.props(s.group)}>
                    <div {...stylex.props(s.legend)}>
                      <span {...stylex.props(s.strong)}>{way.name}</span>
                      <span {...stylex.props(s.quiet)}>{way.metalName}</span>
                    </div>
                    <div {...stylex.props(s.dials)}>
                      {WAY_IDS.map(id => {
                        const isOn = id === wayId;
                        return (
                          <button key={id} type="button" aria-label={\`\${WAYS[id].name}, \${WAYS[id].metalName}\`} aria-pressed={isOn} onClick={() => chooseWay(id)} {...stylex.props(s.dial, isOn && s.round)}>
                            <Photo shot={FACE} dyes={WAYS[id].dyes} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div {...stylex.props(s.group)}>
                    <div {...stylex.props(s.legend)}>
                      <span {...stylex.props(s.strong)}>{strap.name}</span>
                      <span {...stylex.props(s.quiet)}>{strap.extra > 0 ? \`adds \${money(strap.extra)}\` : 'included'}</span>
                    </div>
                    <div {...stylex.props(s.straps)}>
                      {STRAP_IDS.map(id => {
                        const isOn = id === strapId;
                        return (
                          <button key={id} type="button" aria-label={STRAPS[id].name} aria-pressed={isOn} title={STRAPS[id].name} onClick={() => setStrapId(id)} {...stylex.props(s.strap, isOn && s.round)}>
                            <Photo shot={LEATHER} dyes={id === 'tan' ? [] : [{part: 'strap', hex: STRAPS[id].base}]} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div {...stylex.props(s.group)}>
                    <div {...stylex.props(s.legend)}>
                      <span {...stylex.props(s.strong)}>{size} mm across</span>
                      <button type="button" onClick={() => setView('wrist')} {...stylex.props(s.textLink)}>
                        See it on your wrist
                      </button>
                    </div>
                    <div {...stylex.props(s.sizes)}>
                      {SIZES.map(({id}) => {
                        const isOn = id === size;
                        const isOut = way.stock[id] === 0;
                        return (
                          <button key={id} type="button" aria-pressed={isOn} aria-label={\`\${id} mm\${isOut ? ', sold out' : ''}\`} onClick={() => setSize(id)} {...stylex.props(s.size, isOut && s.sizeOut, isOn && s.sizeOn)}>
                            <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <circle cx="24" cy="24" r={id * 0.46} />
                              <circle cx="24" cy="24" r={id * 0.385} opacity="0.45" />
                              <path d={\`M24 \${24 - id * 0.24} V24 L\${24 + id * 0.16} \${24 + id * 0.1}\`} strokeLinecap="round" />
                            </svg>
                            <span {...stylex.props(s.num)}>{isOut ? \`\${id}, sold out\` : \`\${id} mm\`}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div {...stylex.props(s.group)}>
                    {!isPhone && addButton}
                    <div {...stylex.props(s.stock)} role="status">
                      <span {...stylex.props(s.dot(stockColor))} />
                      {stockText}
                    </div>
                  </div>

                  <div {...stylex.props(s.folds)}>
                    <Collapsible defaultIsOpen={false} trigger={<span {...stylex.props(s.strong)}>Delivery and returns</span>}>
                      <p {...stylex.props(s.prose)}>Free by courier in two days. Wear it for 30 days; if it is not right, we collect it and refund you in full.</p>
                    </Collapsible>
                    <Collapsible defaultIsOpen={false} trigger={<span {...stylex.props(s.strong)}>Care and service</span>}>
                      <p {...stylex.props(s.prose)}>Five year guarantee. We service it for $90 at any age, and sell every part to people who would rather do it themselves.</p>
                    </Collapsible>
                  </div>
                </div>
              </div>

              <section {...stylex.props(s.section)}>
                <Heading level={2}>Measurements and movement</Heading>
                <dl {...stylex.props(s.specs)}>
                  {SPECS.map(([name, value]) => (
                    <div key={name}>
                      <dt {...stylex.props(s.quiet)}>{name}</dt>
                      <dd {...stylex.props(s.spec)}>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section ref={reviewsRef} {...stylex.props(s.section)}>
                <Heading level={2}>What owners say</Heading>
                <div {...stylex.props(s.reviews)}>
                  <div>
                    <div {...stylex.props(s.mean)}>
                      <span {...stylex.props(s.meanBig)}>{REVIEW_MEAN}</span>
                      <div>
                        <Stars value={REVIEW_MEAN} size={18} />
                        <div {...stylex.props(s.quiet, s.num)}>{REVIEW_TOTAL} reviews</div>
                      </div>
                    </div>
                    {[5, 4, 3, 2, 1].map(n => {
                      const isOn = band === n;
                      const width = \`\${(STAR_COUNTS[n] / STAR_COUNTS[5]) * 100}%\`;
                      return (
                        <button key={n} type="button" aria-pressed={isOn} aria-label={\`\${n} stars, \${STAR_COUNTS[n]} reviews\`} onClick={() => setBand(isOn ? null : n)} {...stylex.props(s.bandRow, isOn && s.bandOn)}>
                          <span>{n}</span>
                          <span {...stylex.props(s.track)}>
                            <span {...stylex.props(s.fill(width))} />
                          </span>
                          <span {...stylex.props(s.quiet)} style={{textAlign: 'end'}}>
                            {STAR_COUNTS[n]}
                          </span>
                        </button>
                      );
                    })}
                    <div {...stylex.props(s.fit)}>
                      <span {...stylex.props(s.strong)}>True to size for most people</span>
                      <div {...stylex.props(s.fitTrack)} role="img" aria-label="Owners place it just under true to size">
                        {range(5).map(i => (
                          <span key={i} {...stylex.props(s.fitCell)} />
                        ))}
                        <span {...stylex.props(s.fitPin(\`\${FIT_MEAN}%\`))} />
                      </div>
                      <div {...stylex.props(s.legend, s.quiet)}>
                        <span>Wears small</span>
                        <span>Wears large</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    {band === null && (
                      <div {...stylex.props(s.photos)}>
                        {withPhotos.map(r => (
                          <button key={r.id} type="button" aria-label={\`Open \${r.who}'s photo\`} onClick={() => setPhotoId(r.id)} {...stylex.props(s.photo)}>
                            <ReviewPhoto review={r} />
                          </button>
                        ))}
                      </div>
                    )}
                    {band !== null && (
                      <div {...stylex.props(s.legend)}>
                        <span {...stylex.props(s.strong)}>
                          {listed.length} of {STAR_COUNTS[band]} with {band} {band === 1 ? 'star' : 'stars'}
                        </span>
                        <Button label="Show all" variant="ghost" size="sm" onClick={() => setBand(null)} />
                      </div>
                    )}
                    {listed.length === 0 && <EmptyState isCompact title="No written reviews here" description="These four people left a rating without a comment." />}
                    {listed.map(r => {
                      const hasVoted = voted.includes(r.id);
                      return (
                        <article key={r.id} {...stylex.props(s.review)}>
                          <Stars value={r.stars} />
                          <div {...stylex.props(s.reviewTitle)}>{r.title}</div>
                          <p {...stylex.props(s.prose)}>{r.text}</p>
                          <div {...stylex.props(s.meta)}>
                            <span>{r.who}</span>
                            <span {...stylex.props(s.verified)}>
                              <CheckIcon size={14} /> Bought here
                            </span>
                            <span>
                              {WAYS[r.wayId].name}, {r.size} mm, worn {r.worn}
                            </span>
                            <Button label={\`Helpful, \${r.helpful + (hasVoted ? 1 : 0)}\`} variant={hasVoted ? 'secondary' : 'ghost'} size="sm" aria-pressed={hasVoted} onClick={() => setVoted(prev => (hasVoted ? prev.filter(x => x !== r.id) : [...prev, r.id]))} />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          </LayoutContent>
        }
        footer={
          isPhone ? (
            <LayoutFooter hasDivider padding={0} style={{paddingInline: 16, backgroundColor: 'var(--page)'}}>
              <div {...stylex.props(s.footer)}>
                <div style={{flexShrink: 0}}>
                  <div {...stylex.props(s.strong, s.num)}>{money(price)}</div>
                  <div {...stylex.props(s.quiet)}>
                    {way.name}, {size} mm
                  </div>
                </div>
                {addButton}
              </div>
            </LayoutFooter>
          ) : undefined
        }
      />

      <Dialog isOpen={photo !== null} onOpenChange={isOpen => !isOpen && setPhotoId(null)} width={isPhone ? 'calc(100vw - 24px)' : 860} padding={0} aria-label="Owner photo">
        {photo && (
          <div {...stylex.props(s.light)}>
            <div {...stylex.props(s.lightArt)}>
              <ReviewPhoto review={photo} />
            </div>
            <div {...stylex.props(s.lightText)}>
              <Stars value={photo.stars} />
              <div {...stylex.props(s.reviewTitle)}>{photo.title}</div>
              <p {...stylex.props(s.prose)}>{photo.text}</p>
              <div {...stylex.props(s.quiet)}>
                {photo.who}, {WAYS[photo.wayId].name} {photo.size} mm on {STRAPS[photo.strapId].name.toLowerCase()}
              </div>
              <div style={{display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap'}}>
                <Button
                  label="Show me this one"
                  variant="primary"
                  onClick={() => {
                    setWayId(photo.wayId);
                    setStrapId(photo.strapId);
                    setSize(photo.size);
                    setView('front');
                    setPhotoId(null);
                    topRef.current?.scrollIntoView();
                  }}
                />
                <Button label="Close" variant="secondary" onClick={() => setPhotoId(null)} />
              </div>
            </div>
          </div>
        )}
      </Dialog>

      <Drawer isOpen={isBagOpen} onOpenChange={setIsBagOpen} label="Bag" width="min(420px, 100vw)" padding={0}>
        <div {...stylex.props(s.bag)}>
          <div style={{padding: '16px 12px 8px 20px'}}>
            <DrawerHeader title="Bag" onOpenChange={setIsBagOpen} />
          </div>
          <div {...stylex.props(s.bagList)}>
            {bag.length === 0 && <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Your bag is empty" description="Pick a dial, a strap and a size." />}
            {bag.map(line => {
              const extra = STRAPS[line.strapId].extra;
              return (
                <div key={\`\${line.wayId}\${line.strapId}\${line.size}\`} {...stylex.props(s.bagRow)}>
                  <div {...stylex.props(s.bagArt)}>
                    <View view="front" wayId={line.wayId} strapId={line.strapId} size={line.size} />
                  </div>
                  <div style={{flexGrow: 1, minWidth: 0}}>
                    <div {...stylex.props(s.legend, s.strong)}>
                      <span>Fieldwatch {WAYS[line.wayId].name}</span>
                      <span {...stylex.props(s.num)}>{money((BASE_PRICE + extra) * line.qty)}</span>
                    </div>
                    <div {...stylex.props(s.quiet, s.num)}>
                      {line.size} mm, {STRAPS[line.strapId].name.toLowerCase()}
                      {line.qty > 1 ? \`, \${line.qty} of them\` : ''}
                    </div>
                    <div style={{marginTop: 8, marginInlineStart: -10}}>
                      <Button label="Remove" variant="ghost" size="sm" onClick={() => setBag(prev => prev.filter(l => l !== line))} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.bagFoot)}>
            <div {...stylex.props(s.legend, s.reviewTitle)}>
              <span>Total with delivery</span>
              <span {...stylex.props(s.num)}>{money(subtotal)}</span>
            </div>
            <Button label="Go to checkout" variant="primary" size="lg" width="100%" isDisabled={bag.length === 0} onClick={() => toast({body: 'Checkout would open here'})} />
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export default function ProductDetailGallery() {
  return (
    <ToastViewport position="bottomStart">
      <ProductPage />
    </ToastViewport>
  );
}
`;export{e as default};