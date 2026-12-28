var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tessera 75, the feature story and reviews for one keyboard.
 *
 * Frame: Layout height="fill". The 60px header is the buying bar: name, jump
 * links, price and Add stay in reach while the page scrolls through five
 * parts: the keyboard, its layers, its switches, its light, its reviews.
 *
 * The keyboard is one studio photograph with every key mapped on it. Typing
 * darkens the key you hit, a color dyes the case, the letter keys and the
 * accents, and after dark the legends light up. The cutaways of its layers
 * and switches are diagrams, drawn from the same key table.
 *
 * Interaction contract:
 *   type, or press a key         the same key goes down on the photograph
 *   color                        dyes the photographs and repaints the diagrams
 *   layers                       a slider lifts them apart; pick one to read it
 *   switches                     push the key down and watch weight and contact
 *   light                        brightness trades against days between charges
 *   reviews                      filter by stars, switch and photos; sort; write
 *                                one, and the average and the bars move
 *
 * Responsive contract:
 *   >=960px   picture and text side by side; review summary sticks
 *   <960px    stacked, picture first
 *   <640px    jump links go; the keyboard keeps its full width at 358px
 *
 * Fixture policy: fixed reviews and counts. No clock. Photographs ship with
 * the site under public/images.
 */

import {useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {CheckIcon, PencilLineIcon, SearchIcon, StarIcon} from 'lucide-react';

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  alphas: {luma: 186, d: 'M1074 281 1071 279 1006 280 993 286 990 293 994 341 996 343 1082 343 1084 336 1079 321zM267 230 265 282 273 285 297 285 302 288 300 291 298 347 300 349 323 349 326 347 361 349 363 347 363 326 357 287 359 285 370 285 372 288 369 297 368 347 387 351 385 354 384 409 394 414 399 412 447 411 449 403 445 396 444 372 445 363 450 355 445 350 447 348 457 348 459 350 455 354 454 410 456 412 487 412 492 415 490 418 490 468 486 477 395 478 383 485 381 545 383 547 802 544 804 540 795 516 795 478 797 476 837 475 839 473 839 467 832 462 838 455 832 447 832 436 836 426 836 417 832 413 834 411 843 411 845 413 841 417 844 473 846 475 906 474 908 470 902 454 899 412 901 410 925 410 939 406 933 386 932 367 935 353 932 348 934 346 959 343 984 343 988 331 983 287 975 280 952 280 949 277 947 268 944 265 945 252 942 247 943 230 941 219 937 214 899 214 884 225 887 276 884 280 879 278 872 263 875 257 874 235 877 226 868 214 830 214 815 227 816 246 819 251 817 257 818 278 816 280 807 273 803 263 807 256 806 245 810 240 810 227 798 214 763 214 747 227 749 278 747 280 740 276 738 266 737 236 742 228 729 214 692 215 679 226 680 278 677 281 669 279 668 268 665 264 669 257 669 236 673 228 661 215 624 215 614 223 610 229 611 279 609 281 601 276 597 257 600 239 605 234 605 228 592 215 555 215 550 219 545 214 540 216 546 222 542 228 542 279 540 281 532 275 533 266 527 255 527 239 537 229 527 218 517 213 508 213 502 216 497 212 478 212 469 217 470 220 478 222 473 229 473 279 470 282 462 278 461 272 456 265 461 259 461 248 468 234 468 229 461 222 460 215 457 212 419 212 412 217 405 228 404 280 402 282 392 276 388 246 395 237 398 228 384 212 349 212 340 218 336 215 332 217 334 221 340 221 336 229 335 276 332 282 325 278 325 274 319 267 318 243 326 237 323 222 327 215 325 212 320 215 310 212 280 212 273 217zM623 412 632 412 634 414 631 418 632 473 627 475 621 469 615 458 621 452 621 433 625 424 625 418 621 414zM552 412 562 412 564 414 560 418 560 474 558 476 553 474 549 468 551 441 555 431 555 419 550 414zM763 411 773 411 775 413 771 417 772 474 761 464 757 456 759 453 762 455 765 453 763 443 766 439 766 421 761 413zM690 411 704 411 706 413 701 418 703 467 701 475 692 469 686 458 688 453 693 452 693 442 696 437 696 421 690 416zM518 348 528 350 525 354 525 409 523 411 517 405 520 396 515 391 515 382 520 377 520 357 516 351zM793 347 805 347 807 349 804 352 806 407 804 409 799 405 801 399 799 394 799 366 794 361zM724 347 736 347 738 349 734 353 736 408 734 410 731 408 726 396 724 362 729 354 722 349zM657 347 667 347 669 349 664 354 665 408 663 410 656 406 655 390 652 383 654 379 660 377 660 370 652 366 653 361 659 357 659 353 655 349zM585 347 597 347 599 349 595 354 595 408 593 410 588 409 584 403 585 365 590 360 583 350zM863 344 877 348 873 352 876 407 874 409 870 407 864 398 865 377 863 365 868 359 868 353 861 347zM425 285 439 285 441 287 439 291 438 345 436 347 428 336 428 308 424 303 422 293zM638 284 647 284 649 286 646 290 647 343 645 345 638 340 635 330 635 300zM845 283 854 283 856 285 853 289 855 342 853 344 850 342 850 332 842 320 842 303 847 296 847 290 843 286zM775 283 786 283 788 285 784 289 786 342 784 344 776 336 775 312 771 299 771 286zM564 283 579 284 581 286 577 291 577 343 575 345 570 344 566 336 569 320 563 315 562 285zM705 282 719 285 715 290 716 342 714 344 711 342 711 331 704 327 703 295 707 290 703 284zM501 282 510 287 508 291 508 344 506 346 497 340 497 327 494 318 499 298 498 285zM918 277 925 284 922 289 925 336 923 344 913 333 912 328 913 315 917 307 913 302 916 292 911 286 911 282zM252 213 230 212 225 216 208 215 203 218 198 231 196 283 198 285 237 285 255 281 257 272 254 253 256 250 253 249 251 254 248 251 248 246 257 241 259 227 254 223 255 218z'},
  accents: {luma: 50, d: 'M959 347 945 403 945 408 1030 409 1032 411 1028 473 1030 475 1035 475 1038 478 1035 536 1033 538 1030 535 1022 479 1019 475 967 477 965 479 962 535 962 544 964 546 1031 544 1141 545 1176 544 1178 542 1168 479 1165 475 1114 475 1111 480 1106 536 1104 538 1102 536 1091 482 1091 476 1093 474 1098 474 1100 471 1081 349 1078 345zM134 218 131 224 126 283 128 285 194 283 195 276 182 218zM1096 214 1093 217 1083 273 1084 281 1092 281 1094 283 1086 343 1088 345 1149 345 1151 343 1148 290 1150 276 1144 216 1142 214zM186 145 151 145 140 146 138 148 131 209 133 213 182 212 199 210 199 204z'},
  metal: {luma: 94, d: 'M106 139 75 571 76 579 85 585 1205 582 1212 574 1167 138 1164 132 1156 128 1138 129 1143 142 1142 161 1146 170 1146 180 1141 191 1130 201 1110 208 1091 207 1076 201 1065 191 1061 183 1060 170 1071 152 1071 142 1076 131 1075 128 121 128 111 131zM1153 221 1185 545 1183 553 1179 556 104 555 101 552 123 220 126 217 1145 215zM127 150 130 147 198 147 201 150 203 212 200 215 126 215 123 212z'},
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
function Photo({shot, dyes = [], alt = '', children}: {shot: Shot; dyes?: Tint[]; alt?: string; children?: ReactNode}) {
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
        <img src={\`\${import.meta.env.BASE_URL}images/\${shot.file}.webp\`} alt={alt} decoding="async" draggable={false} {...stylex.props(ph.image)} />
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
  over: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
});

// ============= KEYBOARD =============

type ColorId = 'dune' | 'graphite' | 'moss' | 'sky';

interface Colorway {
  name: string;
  body: string;
  bodyDark: string;
  alpha: string;
  alphaDark: string;
  mod: string;
  modDark: string;
  pop: string;
  popDark: string;
  legend: string;
  popLegend: string;
  /** What to dye on the photograph. Graphite is the board as it was shot. */
  dyes: Tint[];
}

const COLORS: Record<ColorId, Colorway> = {
  graphite: {name: 'Graphite', body: '#5B5A57', bodyDark: '#33322F', alpha: '#EADDC3', alphaDark: '#BBAA8A', mod: '#45474D', modDark: '#26272B', pop: '#235C47', popDark: '#123226', legend: '#3A342B', popLegend: '#F2EFE6', dyes: []},
  dune: {name: 'Dune', body: '#C9B797', bodyDark: '#8E7C5E', alpha: '#F3EADB', alphaDark: '#C9BBA2', mod: '#45474D', modDark: '#26272B', pop: '#C9552A', popDark: '#7E3013', legend: '#3A342B', popLegend: '#FFFFFF', dyes: [{part: 'metal', hex: '#BFA883'}, {part: 'accents', hex: '#C9552A'}]},
  moss: {name: 'Moss', body: '#5E7256', bodyDark: '#36432F', alpha: '#EFEBDA', alphaDark: '#C2BDA7', mod: '#45474D', modDark: '#26272B', pop: '#C9992F', popDark: '#7E5C14', legend: '#2A3227', popLegend: '#2F2406', dyes: [{part: 'metal', hex: '#64785B'}, {part: 'accents', hex: '#C9992F'}]},
  sky: {name: 'Sky', body: '#9DB4C6', bodyDark: '#66808F', alpha: '#E9EFF3', alphaDark: '#B5C1CA', mod: '#45474D', modDark: '#26272B', pop: '#2F628F', popDark: '#1B4060', legend: '#24333F', popLegend: '#FFFFFF', dyes: [{part: 'metal', hex: '#7F97AB'}, {part: 'alphas', hex: '#B7C5CF'}, {part: 'accents', hex: '#2F628F'}]},
};

const COLOR_IDS = Object.keys(COLORS) as ColorId[];

interface Key {
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  tone: 'alpha' | 'mod' | 'pop';
}

type RowSpec = [code: string, label: string, width?: number, tone?: Key['tone']][];

const letters = (text: string): RowSpec => [...text].map(c => [\`Key\${c}\`, c]);
const M = 'mod' as const;

const ROWS: RowSpec[] = [
  [['Escape', 'esc', 1, 'pop']],
  [['Backquote', '\`', 1, 'pop'], ...Array.from({length: 10}, (_, i): RowSpec[number] => [\`Digit\${(i + 1) % 10}\`, \`\${(i + 1) % 10}\`]), ['Minus', '-'], ['Backspace', 'delete', 2, M], ['Home', 'home', 1, 'pop']],
  [['Tab', 'tab', 1.5, M], ['Macro1', 'm1', 1, M], ...letters('QWERTYUIOP'), ['Backslash', '\\\\', 1.5], ['PageUp', 'up', 1, 'pop']],
  [['CapsLock', 'caps', 1.75, M], ['Macro2', 'm2', 1, M], ['KeyA', 'A', 1, M], ...letters('SDFGHJKL'), ['Enter', 'return', 2.25, 'pop'], ['PageDown', 'dn', 1, M]],
  [['ShiftLeft', 'shift', 2.25, M], ['Macro3', 'm3', 1, M], ['Macro4', 'm4', 1, M], ['KeyZ', 'Z', 1, M], ...letters('XCVBNM'), ['ShiftRight', 'shift', 1.75, M], ['ArrowUp', '↑', 1, 'pop']],
  [['ControlLeft', 'ctrl', 1.25, M], ['AltLeft', 'opt', 1.25, M], ['MetaLeft', 'cmd', 1.25, M], ['Space', '', 6], ['MetaRight', 'cmd', 1, M], ['Fn', 'fn', 1, M], ['ArrowLeft', '←', 1, 'pop'], ['ArrowDown', '↓', 1, 'pop'], ['ArrowRight', '→', 1, 'pop']],
];

/** Punctuation without a key of its own sits on the fn layer. */
const ON_FN = ['Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash'];

const U = 40;
const KEYS: Key[] = ROWS.flatMap((row, r) => {
  let x = 0;
  return row.map(([code, label, w = 1, tone = 'alpha']) => {
    // A small gap sets the arrows apart from the keys beside them.
    if (code === 'ArrowLeft') x = 12;
    const key: Key = {code, label, x: x * U, y: r * U + (r > 0 ? 8 : 0), w: w * U, tone};
    x += w;
    return key;
  });
});
const KEYS_WIDE = 15 * U;
const KEYS_TALL = 6 * U + 8;

/** Where each row sits on the photograph: left, right, top, bottom. */
const ON_PHOTO = [
  [127, 1160, 143, 213],
  [125, 1150, 215, 287],
  [122, 1154, 281, 350],
  [118, 1162, 346, 415],
  [113, 1168, 410, 481],
  [108, 1180, 475, 552],
];

const SPOTS = KEYS.map(k => {
  const [left, right, top, bottom] = ON_PHOTO[Math.floor(k.y / U)];
  const unit = (right - left) / KEYS_WIDE;
  return {...k, px: left + k.x * unit, py: top, pw: k.w * unit, ph: bottom - top};
});

/** The channels between the keys, where the light leaks out. */
const GAPS = \`M118 212 H1150 L1186 554 H102z M122 144 H206 V214 H122z M1101 412 H1173 V479 H1101z M943 477 H961 V547 H943z \${SPOTS.map(k => \`M\${k.px + 5} \${k.py + 5} h\${k.pw - 10} v\${k.ph - 9} h\${10 - k.pw}z\`).join(' ')}\`;

const DESK: Shot = {file: 'catalog/ecom-keyboard', size: [1280, 720], x: 0.505, y: 0.5, zoom: 1};

interface BoardProps {
  c: Colorway;
  shot?: Shot;
  alt?: string;
  down?: string[];
  /** Backlight color. The room goes dark around it. */
  glow?: string;
  /** 0 to 1. */
  power?: number;
  turn?: number;
  onPress?: (code: string) => void;
}

/** The photograph, with the legends and whatever the keys are doing drawn over it. */
function Board({c, shot = DESK, alt, down = [], glow, power = 0, turn, onPress}: BoardProps) {
  const isLit = glow !== undefined && power > 0;
  return (
    <Photo shot={shot} dyes={c.dyes} alt={alt}>
      {glow !== undefined && <rect width="1280" height="720" fill="#07080B" opacity="0.74" />}
      {isLit && <path d={GAPS} fill={glow} fillRule="evenodd" opacity={0.75 * power} style={{filter: 'blur(3px)', mixBlendMode: 'screen'}} />}
      {turn !== undefined && <path d="M1108 124 V136" stroke="#4A3312" strokeWidth="4" strokeLinecap="round" transform={\`translate(1108 149) scale(1 0.94) rotate(\${turn}) translate(-1108 -149)\`} />}
      {SPOTS.map(k => {
        const isDown = down.includes(k.code);
        const isAlpha = k.tone === 'alpha';
        const ink = isLit ? glow : isAlpha ? c.legend : k.tone === 'pop' ? c.popLegend : '#E9E6DF';
        const isWord = k.label.length > 1;
        return (
          <g key={k.code} onPointerDown={onPress ? () => onPress(k.code) : undefined} style={{cursor: onPress ? 'pointer' : undefined}}>
            <rect x={k.px + 2} y={k.py + 1} width={k.pw - 4} height={k.ph - 3} rx="7" fill="#120C06" {...stylex.props(s.press, isDown && s.pressDown)} />
            {k.label && (
              <text x={k.px + k.pw / 2} y={k.py + (isWord ? 30 : 33)} textAnchor="middle" fontSize={isWord ? 14 : 21} fontWeight="600" fill={ink} opacity={isLit ? 0.35 + 0.65 * power : glow ? 0.12 : 0.82} fontFamily="var(--font-family-body)" {...stylex.props(s.cap, isDown && s.capDown)} style={{userSelect: 'none', filter: isLit ? \`drop-shadow(0 0 \${2 + 4 * power}px \${glow})\` : undefined}}>
                {k.label}
              </text>
            )}
          </g>
        );
      })}
    </Photo>
  );
}

// ============= LAYERS =============

type LayerId = 'caps' | 'switches' | 'plate' | 'gasket' | 'board' | 'foam' | 'body';

const LAYERS: {id: LayerId; name: string; text: string; weight: string}[] = [
  {id: 'caps', name: 'Keycaps', text: 'PBT plastic, 1.5 mm thick. The letters are dyed into it, so they cannot wear off.', weight: '112 g'},
  {id: 'switches', name: 'Switches', text: 'They pull out and push in by hand. Change one, or all 63.', weight: '141 g'},
  {id: 'plate', name: 'Plate', text: 'Fiberglass. It gives a little under your fingers, where steel would not.', weight: '64 g'},
  {id: 'gasket', name: 'Gaskets', text: 'Ten soft strips. The plate rests on these and never touches the metal, which is why it sounds low.', weight: '4 g'},
  {id: 'board', name: 'Circuit board', text: 'Reads every key 1,000 times a second. The battery sits under it.', weight: '96 g'},
  {id: 'foam', name: 'Foam', text: 'Fills the hollow, so the case does not ring.', weight: '9 g'},
  {id: 'body', name: 'Case', text: 'Cut from one block of aluminium and blasted with glass beads.', weight: '914 g'},
];

function Slab({depth, side, top, inset = 0}: {depth: number; side: string; top: string; inset?: number}) {
  const box = {x: -14 + inset, y: -14 + inset, width: KEYS_WIDE + 28 - inset * 2, height: KEYS_TALL + 28 - inset * 2, rx: 18 - inset / 2};
  return (
    <g>
      {Array.from({length: depth}, (_, i) => (
        // Down the page is (+x, +y) in the tilted plane, solved from ISO below.
        <rect key={i} {...box} fill={side} transform={\`translate(\${(depth - i) * 0.95} \${(depth - i) * 1.38})\`} />
      ))}
      <rect {...box} fill={top} />
    </g>
  );
}

const ISO = 'matrix(0.86 0.26 -0.594 0.42 0 0)';

function LayerArt({id, c}: {id: LayerId; c: Colorway}): ReactNode {
  switch (id) {
    case 'caps':
      return (
        <g>
          {KEYS.map(k => {
            const top = k.tone === 'alpha' ? c.alpha : k.tone === 'mod' ? c.mod : c.pop;
            const side = k.tone === 'alpha' ? c.alphaDark : k.tone === 'mod' ? c.modDark : c.popDark;
            return (
              <g key={k.code}>
                <rect x={k.x + 9} y={k.y + 12} width={k.w - 4} height={U - 4} rx="5" fill={side} />
                <rect x={k.x + 5} y={k.y + 6} width={k.w - 4} height={U - 4} rx="5" fill={side} />
                <rect x={k.x + 2} y={k.y + 2} width={k.w - 4} height={U - 4} rx="5" fill={top} />
              </g>
            );
          })}
        </g>
      );
    case 'switches':
      return (
        <g>
          {KEYS.map(k => {
            const x = k.x + k.w / 2;
            const y = k.y + U / 2;
            return (
              <g key={k.code}>
                <rect x={x - 6} y={y - 4} width="24" height="24" rx="3" fill="#2B2E33" />
                <rect x={x - 12} y={y - 12} width="24" height="24" rx="3" fill="#4C5158" />
                <path d={\`M\${x - 6} \${y} h12 M\${x} \${y - 6} v12\`} stroke={c.pop} strokeWidth="5" />
              </g>
            );
          })}
        </g>
      );
    case 'plate':
      return (
        <g>
          <Slab depth={3} side="#A9A48F" top="#DEDAC8" />
          {KEYS.map(k => (
            <rect key={k.code} x={k.x + k.w / 2 - 12} y={k.y + U / 2 - 12} width="24" height="24" rx="2" fill="#8F8A76" />
          ))}
        </g>
      );
    case 'gasket':
      return (
        <g>
          {[0, 1, 2, 3].flatMap(i =>
            [-10, KEYS_TALL - 2].map(y => (
              <g key={\`\${i}\${y}\`}>
                <rect x={14 + i * 150 + 5} y={y + 7} width="112" height="12" rx="6" fill="#8D2E2E" />
                <rect x={14 + i * 150} y={y} width="112" height="12" rx="6" fill="#D2544E" />
              </g>
            )),
          )}
          {[-10, KEYS_WIDE - 2].map(x => (
            <g key={x}>
              <rect x={x + 5} y="77" width="12" height="110" rx="6" fill="#8D2E2E" />
              <rect x={x} y="70" width="12" height="110" rx="6" fill="#D2544E" />
            </g>
          ))}
        </g>
      );
    case 'board':
      return (
        <g>
          <Slab depth={3} side="#16432F" top="#23684A" inset={4} />
          <g fill="none" stroke="#5BA37F" strokeWidth="2">
            {Array.from({length: 9}, (_, i) => (
              <path key={i} d={\`M\${20 + i * 34} 8 V\${70 + i * 12} H\${330 + i * 30} V240\`} opacity="0.6" />
            ))}
          </g>
          {KEYS.map(k => (
            <circle key={k.code} cx={k.x + k.w / 2} cy={k.y + U / 2} r="4.5" fill="#D8B45A" />
          ))}
          <rect x="470" y="84" width="52" height="52" rx="4" fill="#1B1E21" />
          <rect x="60" y="196" width="90" height="26" rx="4" fill="#C9CDD0" />
        </g>
      );
    case 'foam':
      return (
        <g>
          <Slab depth={8} side="#30343A" top="#565C64" inset={8} />
          {Array.from({length: 56}, (_, i) => (
            <circle key={i} cx={24 + ((i * 97) % 600)} cy={16 + ((i * 61) % 222)} r="3" fill="#434950" />
          ))}
        </g>
      );
    case 'body':
      return (
        <g>
          <Slab depth={26} side={c.bodyDark} top={c.body} />
          <rect x="2" y="2" width={KEYS_WIDE - 4} height={KEYS_TALL - 4} rx="8" fill={c.bodyDark} />
          <rect x="2" y="2" width={KEYS_WIDE - 4} height="12" rx="6" fill="#000000" opacity="0.25" />
          <rect x="230" y="120" width="180" height="60" rx="6" fill="#000000" opacity="0.18" />
        </g>
      );
  }
}

function Exploded({c, lift, picked}: {c: Colorway; lift: number; picked: LayerId}) {
  const step = 8 + lift * 0.62;
  const tall = 330 + LAYERS.length * step;
  return (
    <svg viewBox={\`0 0 760 \${330 + LAYERS.length * 70}\`} width="100%" aria-hidden="true" style={{display: 'block'}}>
      <g transform={\`translate(172 \${(330 + LAYERS.length * 70 - tall) / 2 + 24})\`}>
        <ellipse cx="206" cy={LAYERS.length * step + 170} rx="330" ry="74" fill="var(--cast)" />
        {[...LAYERS].reverse().map((layer, i) => {
          const at = LAYERS.length - 1 - i;
          // Everything stacked on top of the picked layer steps aside.
          const dim = at < LAYERS.findIndex(x => x.id === picked);
          return (
            <g key={layer.id} style={{transform: \`translateY(\${at * step}px)\`, opacity: dim ? 0.1 : 1, transition: 'opacity 180ms'}}>
              <g transform={ISO}>
                <LayerArt id={layer.id} c={c} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

// ============= SWITCHES =============

type SwitchId = 'glide' | 'nudge' | 'hush';

interface SwitchKind {
  name: string;
  stem: string;
  text: string;
  sound: string;
  /** Depth in mm at which the key registers. */
  contact: number;
  force: (mm: number) => number;
}

const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

const SWITCHES: Record<SwitchId, SwitchKind> = {
  glide: {name: 'Glide', stem: '#D9483B', text: 'The same push all the way down. Fast, and easy to hold.', sound: '52 dB', contact: 1.8, force: x => 34 + x * 6.5 + bump(x, 4.05, 0.22) * 18},
  nudge: {name: 'Nudge', stem: '#B5762F', text: 'A small bump tells your finger the key has registered, so you can stop there.', sound: '55 dB', contact: 1.6, force: x => 32 + x * 5.2 + bump(x, 1.1, 0.42) * 24 - bump(x, 1.85, 0.34) * 9 + bump(x, 4.05, 0.22) * 18},
  hush: {name: 'Hush', stem: '#6E8FA8', text: 'Rubber feet catch the stem at both ends. Made for shared rooms and late nights.', sound: '38 dB', contact: 1.9, force: x => 36 + x * 5.6 + bump(x, 4.1, 0.75) * 10},
};

const SWITCH_IDS = Object.keys(SWITCHES) as SwitchId[];

function SwitchCut({kind, travel}: {kind: SwitchKind; travel: number}) {
  const drop = travel * 15;
  const coil = 118 - drop;
  const turns = 7;
  return (
    <svg viewBox="0 0 240 320" width="100%" height="100%" aria-hidden="true" style={{display: 'block'}}>
      <path d="M58 152 L70 92 H170 L182 152z" fill="var(--glass)" />
      <g transform={\`translate(0 \${drop})\`}>
        <path d="M94 44 h52 v14 h-19 v30 h-14 v-30 h-19z" fill={kind.stem} />
        <path d="M84 86 h72 v44 h-12 v38 h-48 v-38 h-12z" fill={kind.stem} />
        <path d="M84 86 h72 v7 h-72z" fill="#FFFFFF" opacity="0.28" />
        <path d="M112 168 h16 v44 h-16z" fill={kind.stem} />
      </g>
      <g fill="none" stroke="var(--spring)" strokeWidth="4" strokeLinecap="round">
        {Array.from({length: turns}, (_, i) => {
          const y = 168 + drop + (i * coil) / turns;
          return <path key={i} d={\`M98 \${y} L142 \${y + coil / turns / 2} L98 \${y + coil / turns}\`} strokeLinejoin="round" />;
        })}
      </g>
      <path d="M46 152 H76 V276 H164 V152 H194 V296 Q194 304 186 304 H54 Q46 304 46 296z" fill="var(--housing)" />
      <path d="M46 152 H76 V162 H46z M164 152 H194 V162 H164z" fill="#FFFFFF" opacity="0.16" />
      <path d={\`M164 \${196} h-8 l\${travel >= kind.contact ? -2 : -14} 22 l\${travel >= kind.contact ? 2 : 14} 22 h8z\`} fill="#D8AE4C" />
      <circle cx="179" cy="218" r="7" fill={travel >= kind.contact ? 'var(--key)' : 'var(--color-border-emphasized)'} />
      <path d="M96 304 v12 M144 304 v12" stroke="#D8AE4C" strokeWidth="6" />
    </svg>
  );
}

const CHART = {w: 350, h: 256, l: 30, r: 10, t: 14, b: 32};
const chartX = (mm: number) => CHART.l + (mm / 4) * (CHART.w - CHART.l - CHART.r);
const chartY = (g: number) => CHART.h - CHART.b - ((g - 20) / 60) * (CHART.h - CHART.t - CHART.b);
const curve = (kind: SwitchKind) => Array.from({length: 81}, (_, i) => \`\${i ? 'L' : 'M'}\${chartX(i / 20).toFixed(1)} \${chartY(kind.force(i / 20)).toFixed(1)}\`).join(' ');

function ForceChart({id, travel}: {id: SwitchId; travel: number}) {
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const kind = SWITCHES[id];
  const label = {fontSize: 14, fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)'} as const;
  return (
    <svg viewBox={\`0 0 \${CHART.w} \${CHART.h}\`} width="100%" role="img" aria-label={\`\${kind.name}: \${Math.round(kind.force(travel))} grams at \${travel} millimetres\`} style={{display: 'block'}}>
      {[20, 40, 60, 80].map(g => (
        <g key={g}>
          <path d={\`M\${CHART.l} \${chartY(g)} H\${CHART.w - CHART.r}\`} stroke="var(--color-border)" />
          <text x={CHART.l - 8} y={chartY(g) + 4} textAnchor="end" style={label}>
            {g}
          </text>
        </g>
      ))}
      {[0, 1, 2, 3, 4].map(mm => (
        <text key={mm} x={chartX(mm)} y={CHART.h - 10} textAnchor={mm === 4 ? 'end' : 'middle'} style={label}>
          {mm === 4 ? '4 mm' : mm}
        </text>
      ))}
      {SWITCH_IDS.filter(x => x !== id).map(x => (
        <path key={x} d={curve(SWITCHES[x])} fill="none" stroke="var(--color-text-disabled)" strokeWidth="1.5" />
      ))}
      <clipPath id={clip}>
        <rect x="0" y="0" width={chartX(travel)} height={CHART.h} />
      </clipPath>
      <path d={curve(kind)} fill="none" stroke={kind.stem} strokeWidth="3" opacity="0.35" />
      <path d={curve(kind)} fill="none" stroke={kind.stem} strokeWidth="3.5" clipPath={\`url(#\${clip})\`} />
      <path d={\`M\${chartX(kind.contact)} \${chartY(20)} V\${CHART.t + 14}\`} stroke="var(--color-text-primary)" strokeDasharray="3 4" />
      <text x={chartX(kind.contact) + 7} y={CHART.t + 16} style={{...label, fill: 'var(--color-text-primary)'}}>
        registers
      </text>
      <circle cx={chartX(travel)} cy={chartY(kind.force(travel))} r="7" fill={kind.stem} stroke="var(--page)" strokeWidth="3" />
    </svg>
  );
}

// ============= REVIEWS =============

type SceneId = 'studio' | 'cafe' | 'night' | 'attic';

interface Review {
  id: string;
  who: string;
  stars: number;
  title: string;
  text: string;
  kind: SwitchId;
  color: ColorId;
  days: number;
  helpful: number;
  /** 1 quiet to 5 loud. */
  sound: number;
  scene?: SceneId;
  isMine?: boolean;
}

const REVIEWS: Review[] = [
  {id: 'k1', who: 'Dana Achterberg', stars: 5, title: 'Finally a keyboard my office can live with', text: 'I sit a meter from two people who take calls all day. With Hush switches nobody has said a word. It feels soft without feeling mushy.', kind: 'hush', color: 'moss', days: 4, helpful: 88, sound: 1, scene: 'studio'},
  {id: 'k2', who: 'Yusuf Demir', stars: 5, title: 'Heavy in the best way', text: 'It has not moved on the desk once. I swapped the whole thing to Nudge in half an hour with the puller from the box.', kind: 'nudge', color: 'dune', days: 11, helpful: 63, sound: 3, scene: 'cafe'},
  {id: 'k3', who: 'Priya Raman', stars: 4, title: 'Great typing, plain software', text: 'Remapping works in the browser and stays on the board, which is what I wanted. Making a macro took me three tries to work out.', kind: 'glide', color: 'graphite', days: 19, helpful: 41, sound: 3, scene: 'night'},
  {id: 'k4', who: 'Lars Heikkinen', stars: 5, title: 'Coffee test passed', text: 'Half a cup went into it on day two. I took it apart, dried it, put it back. All the screws are the same size, thank you.', kind: 'nudge', color: 'sky', days: 26, helpful: 57, sound: 4, scene: 'attic'},
  {id: 'k5', who: 'Camille Fournier', stars: 3, title: 'Taller than I expected', text: 'The front edge is 19 mm high and I needed a wrist rest after a week. With the rest it is lovely.', kind: 'glide', color: 'dune', days: 33, helpful: 36, sound: 3},
  {id: 'k6', who: 'Owen Mbeki', stars: 5, title: 'Quiet, but not silent', text: 'The space bar still makes a low knock. Everything else disappears.', kind: 'hush', color: 'graphite', days: 40, helpful: 24, sound: 2},
  {id: 'k7', who: 'Sofia Lindgren', stars: 2, title: 'Two keys double typed', text: 'E and T sent twice from the first day. Support posted new switches and that fixed it, but it should not leave the factory like that.', kind: 'glide', color: 'sky', days: 52, helpful: 45, sound: 3},
  {id: 'k8', who: 'Theo Marchetti', stars: 4, title: 'Lights off, battery forever', text: 'I charged it in spring and again in autumn. With lights on I get about three weeks.', kind: 'nudge', color: 'moss', days: 61, helpful: 19, sound: 4},
];

/** Ratings left without a comment, so the totals look like a real product. */
const SILENT: Record<number, number> = {5: 608, 4: 146, 3: 35, 2: 10, 1: 7};

/** How each owner framed their picture. */
const SCENES: Record<SceneId, Shot> = {
  studio: {...DESK, zoom: 1.02},
  cafe: {...DESK, x: 0.78, y: 0.36, zoom: 1.8},
  night: {...DESK, x: 0.42, y: 0.5, zoom: 1.3},
  attic: {...DESK, x: 0.24, y: 0.66, zoom: 1.75},
};

function ReviewPhoto({review}: {review: Review}) {
  if (!review.scene) return null;
  const alt = \`\${review.who}'s \${COLORS[review.color].name} keyboard on a desk\`;
  const isNight = review.scene === 'night';
  return <Board c={COLORS[review.color]} shot={SCENES[review.scene]} alt={alt} glow={isNight ? '#FFC98A' : undefined} power={isNight ? 0.8 : 0} />;
}

const ago = (days: number) => (days === 0 ? 'Just now' : days < 14 ? \`\${days} days ago\` : days < 60 ? \`\${Math.round(days / 7)} weeks ago\` : \`\${Math.round(days / 30)} months ago\`);
const SOUND_WORDS = ['Silent', 'Quiet', 'Medium', 'Clicky', 'Loud'];
const range = (n: number) => Array.from({length: n}, (_, i) => i);

const SORTS = [
  {value: 'helpful', label: 'Most helpful'},
  {value: 'recent', label: 'Newest'},
  {value: 'low', label: 'Lowest rated'},
];

// ============= STYLES =============

const VARS = {
  '--key': 'light-dark(#C24A17, #F7995F)',
  '--key-soft': 'light-dark(rgba(194, 74, 23, 0.1), rgba(247, 153, 95, 0.16))',
  '--stage': 'light-dark(#ECE9E4, #26272A)',
  '--cast': 'light-dark(rgba(50, 40, 28, 0.13), rgba(0, 0, 0, 0.4))',
  '--glass': 'light-dark(rgba(120, 130, 140, 0.24), rgba(210, 220, 230, 0.16))',
  '--housing': 'light-dark(#3D4249, #6A7079)',
  '--spring': 'light-dark(#8D969F, #C3CAD1)',
  '--star': 'light-dark(#C98A00, #F2C14E)',
  '--page': 'light-dark(#FFFFFF, #17181A)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  cap: {transitionProperty: 'transform', transitionDuration: {default: '90ms', [CALM]: '0ms'}},
  capDown: {transform: 'translateY(4px)'},
  press: {opacity: 0, transitionProperty: 'opacity', transitionDuration: {default: '90ms', [CALM]: '0ms'}},
  pressDown: {opacity: 0.45},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', gap: {default: 20, [PHONE]: 12}, width: '100%', height: 60},
  mini: {position: 'relative', width: 62, height: 36, borderRadius: 8, flexShrink: 0},
  name: {fontFamily: 'var(--font-family-heading)', fontSize: '1.0625rem', fontWeight: 600, whiteSpace: 'nowrap'},
  jumps: {display: {default: 'flex', [NARROW]: 'none'}, gap: 2, marginInlineStart: 12},
  jump: {height: 32, paddingInline: 12, borderWidth: 0, borderRadius: 16, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'var(--color-text-secondary)', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', outline: RING},
  jumpOn: {color: 'var(--color-text-primary)', backgroundColor: 'var(--color-overlay-pressed)'},
  push: {flexGrow: 1},

  hero: {backgroundColor: 'var(--stage)', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 40, [PHONE]: 28}, paddingBottom: {default: 36, [PHONE]: 24}, scrollMarginTop: 0},
  wrap: {maxWidth: 1160, marginInline: 'auto'},
  heroTop: {display: 'flex', alignItems: {default: 'flex-end', [NARROW]: 'flex-start'}, flexDirection: {default: 'row', [NARROW]: 'column'}, justifyContent: 'space-between', gap: {default: 32, [NARROW]: 12}, marginBottom: {default: 28, [PHONE]: 20}},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '3.5rem', [PHONE]: '2.5rem'}, lineHeight: 1.02, fontWeight: 600, letterSpacing: '-0.035em'},
  lede: {margin: 0, maxWidth: 440, fontSize: '1.0625rem', lineHeight: '26px', color: 'var(--color-text-secondary)'},
  board: {position: 'relative', aspectRatio: '1280 / 576', borderRadius: {default: 24, [PHONE]: 14}, touchAction: 'manipulation'},
  boardDark: {borderRadius: {default: 24, [PHONE]: 14}, position: 'relative', aspectRatio: '1280 / 576', boxShadow: '0 0 90px rgba(255, 220, 180, 0.06)'},
  shot: {position: 'relative', aspectRatio: '4 / 3'},
  heroFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginTop: {default: 22, [PHONE]: 16}},
  colors: {display: 'flex', gap: {default: 6, [PHONE]: 0}, flexWrap: 'wrap', marginInlineStart: {default: 0, [PHONE]: -4}},
  color: {display: 'flex', alignItems: 'center', gap: {default: 8, [PHONE]: 6}, height: 40, paddingInlineStart: 6, paddingInlineEnd: {default: 14, [PHONE]: 11}, borderWidth: 0, borderRadius: 20, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 500, cursor: 'pointer', outline: RING},
  colorOn: {backgroundColor: 'var(--page)', boxShadow: 'var(--shadow-low)'},
  chip: (left: string, right: string) => ({width: 28, height: 28, borderRadius: 14, backgroundImage: \`linear-gradient(90deg, \${left} 50%, \${right} 50%)\`, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14)'}),
  typed: {display: 'flex', alignItems: 'center', minHeight: 40, minWidth: {default: 260, [PHONE]: 0}, justifyContent: {default: 'flex-end', [PHONE]: 'flex-start'}, fontSize: '1.0625rem', fontWeight: 500, whiteSpace: 'pre', overflow: 'hidden'},

  section: {maxWidth: 1224, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 88, [PHONE]: 56}, scrollMarginTop: 0},
  split: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.25fr) minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 28, alignItems: 'center'},
  h2: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '2rem', [PHONE]: '1.625rem'}, lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.02em'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  art: {borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--stage)', overflow: 'hidden', padding: {default: '8px 16px 20px', [PHONE]: '4px 4px 16px'}},
  artFoot: {maxWidth: 320, marginInline: 'auto', paddingInline: 12},
  layers: {display: 'flex', flexDirection: 'column', marginTop: 20, marginInline: -12},
  layer: {display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 12, width: '100%', paddingInline: 12, paddingBlock: 10, borderWidth: 0, borderRadius: 12, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: '0.9375rem', lineHeight: '22px', textAlign: 'start', cursor: 'pointer', outline: RING},
  layerOn: {backgroundColor: 'var(--key-soft)'},
  layerText: {gridColumn: '1 / -1', marginTop: 2, fontSize: '0.875rem', lineHeight: '20px', color: 'var(--color-text-secondary)'},

  bench: {display: 'grid', gridTemplateColumns: {default: '190px minmax(0, 1fr)', [PHONE]: '92px minmax(0, 1fr)'}, columnGap: {default: 24, [PHONE]: 8}, alignItems: 'center', padding: {default: 28, [PHONE]: 14}, borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--stage)'},
  benchFoot: {gridColumn: '1 / -1', marginTop: 12},
  facts: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, margin: 0, marginTop: 24},
  fact: {margin: 0, fontSize: '1.375rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},

  dark: {marginTop: {default: 88, [PHONE]: 56}, backgroundColor: '#0E0F12', color: '#EDEEF0', paddingBlock: {default: 72, [PHONE]: 44}, paddingInline: {default: 32, [PHONE]: 16}, colorScheme: 'dark'},
  darkRow: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'}, gap: 32, alignItems: 'end', marginTop: 36},
  darkText: {color: '#A9ADB5'},
  days: {fontSize: '3rem', lineHeight: 1, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  glows: {display: 'flex', gap: 10},
  glow: (color: string) => ({width: 40, height: 40, padding: 0, borderWidth: 0, borderRadius: 20, backgroundColor: color, cursor: 'pointer'}),
  glowRing: {outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'}, outlineOffset: 5},
  glowOn: {boxShadow: '0 0 0 3px #0E0F12, 0 0 0 5px #FFFFFF'},

  reviews: {display: 'grid', gridTemplateColumns: {default: '320px minmax(0, 1fr)', [NARROW]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 36, alignItems: 'start', marginTop: 24, paddingBottom: 88},
  summary: {position: {default: 'sticky', [NARROW]: 'static'}, top: 24, display: 'flex', flexDirection: 'column', gap: 26},
  mean: {display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12},
  band: {display: 'grid', gridTemplateColumns: '14px 1fr 34px', alignItems: 'center', gap: 12, width: '100%', height: 32, paddingInline: 8, marginInline: -8, boxSizing: 'content-box', borderWidth: 0, borderRadius: 8, backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}}, color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', outline: RING, fontVariantNumeric: 'tabular-nums'},
  bandOn: {backgroundColor: 'var(--color-overlay-pressed)', fontWeight: 600},
  track: {height: 8, borderRadius: 4, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden'},
  fill: (width: string) => ({display: 'block', width, height: '100%', borderRadius: 4, backgroundColor: 'var(--star)', transitionProperty: 'width', transitionDuration: '240ms'}),
  end: {textAlign: 'end'},
  meters: {display: 'flex', flexDirection: 'column', gap: 18},
  meterRow: {display: 'flex', justifyContent: 'space-between', gap: 8},
  meter: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', alignItems: 'end', gap: 3, height: 34, marginBlock: 6},
  cell: (height: string) => ({height, minHeight: 4, borderRadius: 3, backgroundColor: 'var(--color-border-emphasized)'}),
  cellTop: {backgroundColor: 'var(--key)'},
  photos: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, gap: {default: 12, [PHONE]: 8}, marginBottom: 20},
  photo: {position: 'relative', aspectRatio: '4 / 3', padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'zoom-in', backgroundColor: 'var(--stage)', outline: RING, outlineOffset: 2},
  tools: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingBottom: 6},
  review: {paddingBlock: 22, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8},
  mine: {backgroundColor: 'var(--key-soft)', marginInline: -16, paddingInline: 16, borderRadius: 16, borderBottomColor: 'transparent'},
  reviewTitle: {fontSize: '1.0625rem', fontWeight: 600, lineHeight: '24px'},
  meta: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, color: 'var(--color-text-secondary)'},
  verified: {display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--color-text-success)'},
  stars: {display: 'inline-flex', gap: 2, color: 'var(--star)'},

  form: {display: 'flex', flexDirection: 'column', gap: 18, padding: 20},
  pick: {display: 'flex', gap: 4, marginInlineStart: -6},
  pickStar: {display: 'grid', placeItems: 'center', width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 12, backgroundColor: 'transparent', color: 'var(--star)', cursor: 'pointer', outline: RING},
  error: {color: 'var(--color-text-error)'},
  formFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  big: {padding: 24, display: 'flex', flexDirection: 'column', gap: 8},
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

function Meter({name, low, high, cells}: {name: string; low: string; high: string; cells: number[]}) {
  const top = Math.max(...cells);
  return (
    <div>
      <div {...stylex.props(s.strong)}>{name}</div>
      <div {...stylex.props(s.meter)} role="img" aria-label={\`\${name}, from \${low.toLowerCase()} to \${high.toLowerCase()}: \${cells.join(', ')} percent\`}>
        {cells.map((n, i) => {
          const height = \`\${(n / top) * 100}%\`;
          return <span key={i} {...stylex.props(s.cell(height), n === top && s.cellTop)} />;
        })}
      </div>
      <div {...stylex.props(s.meterRow, s.quiet)}>
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

function ReviewForm({kind, color, onSend, onClose}: {kind: SwitchId; color: ColorId; onSend: (review: Review) => void; onClose: () => void}) {
  const [stars, setStars] = useState(0);
  const [who, setWho] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [sound, setSound] = useState(3);
  const [isTried, setIsTried] = useState(false);
  const need = (value: string, message: string) => (isTried && value.trim() === '' ? ({type: 'error', message} as const) : undefined);

  function send() {
    setIsTried(true);
    if (stars === 0 || !who.trim() || !title.trim() || !text.trim()) return;
    onSend({id: 'mine', who: who.trim(), stars, title: title.trim(), text: text.trim(), kind, color, days: 0, helpful: 0, sound, isMine: true});
  }

  return (
    <div {...stylex.props(s.form)}>
      <div>
        <span {...stylex.props(s.strong)}>How was it?</span>
        <div {...stylex.props(s.pick)} role="radiogroup" aria-label="Stars">
          {range(5).map(i => (
            <button key={i} type="button" role="radio" aria-checked={stars === i + 1} aria-label={\`\${i + 1} stars\`} onClick={() => setStars(i + 1)} {...stylex.props(s.pickStar)}>
              <StarIcon size={28} fill={i < stars ? 'currentColor' : 'none'} strokeWidth={1.4} />
            </button>
          ))}
        </div>
        {isTried && stars === 0 && <span {...stylex.props(s.error)}>Pick a number of stars</span>}
      </div>
      <TextInput label="Your name" value={who} onChange={setWho} status={need(who, 'Add the name to show')} />
      <TextInput label="In one line" value={title} onChange={setTitle} status={need(title, 'Give it a title')} />
      <TextArea label="What should people know?" rows={4} value={text} onChange={setText} status={need(text, 'Write a sentence or two')} />
      <Slider label={\`Sound: \${SOUND_WORDS[sound - 1].toLowerCase()}\`} min={1} max={5} step={1} value={sound} onChange={setSound} valueDisplay="none" />
      <div {...stylex.props(s.formFoot)}>
        <Button label="Cancel" variant="ghost" onClick={onClose} />
        <Button label="Post review" variant="primary" onClick={send} />
      </div>
    </div>
  );
}

// ============= PAGE =============

const PARTS = [
  {id: 'board', name: 'Keyboard'},
  {id: 'layers', name: 'Inside'},
  {id: 'switches', name: 'Switches'},
  {id: 'light', name: 'Light'},
  {id: 'reviews', name: 'Reviews'},
];

const GLOWS = [
  {name: 'Lamp', color: '#FFC98A'},
  {name: 'White', color: '#F1F4FF'},
  {name: 'Coral', color: '#FF8B73'},
  {name: 'Lagoon', color: '#6FE3D6'},
];

function FeaturePage() {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const toast = useToast();
  const rootRef = useRef<HTMLDivElement>(null);

  const [part, setPart] = useState('board');
  const [colorId, setColorId] = useState<ColorId>('graphite');
  const [kindId, setKindId] = useState<SwitchId>('nudge');
  const [down, setDown] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [lift, setLift] = useState(70);
  const [picked, setPicked] = useState<LayerId>('caps');
  const [travel, setTravel] = useState(1.6);
  const [light, setLight] = useState(60);
  const [glow, setGlow] = useState(GLOWS[0].color);
  const [cart, setCart] = useState(0);
  const [mine, setMine] = useState<Review[]>([]);
  const [band, setBand] = useState<number | null>(null);
  const [onlyKind, setOnlyKind] = useState('all');
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [sort, setSort] = useState('helpful');
  const [voted, setVoted] = useState<string[]>([]);
  const [isWriting, setIsWriting] = useState(false);
  const [photoId, setPhotoId] = useState<string | null>(null);

  const c = COLORS[colorId];
  const kind = SWITCHES[kindId];

  /** Marks which part is under the header, for the jump links. */
  useEffect(() => {
    const seen = new IntersectionObserver(
      entries => {
        for (const entry of entries) if (entry.isIntersecting) setPart(entry.target.id);
      },
      {rootMargin: '-35% 0px -60% 0px'},
    );
    for (const {id} of PARTS) {
      const el = document.getElementById(id);
      if (el) seen.observe(el);
    }
    return () => seen.disconnect();
  }, []);

  /** The real keyboard drives the one in the photograph, unless you are filling in a field. */
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.closest('input, textarea, dialog, [role="slider"], [role="listbox"]') !== null;
    function press(event: KeyboardEvent) {
      if (isTyping(event.target) || part !== 'board') return;
      const onButton = event.target instanceof HTMLElement && event.target.closest('button') !== null;
      if (event.code === 'Space' && !onButton) event.preventDefault();
      const code = ON_FN.includes(event.code) ? 'Fn' : event.code;
      setDown(prev => (prev.includes(code) ? prev : [...prev, code]));
      if (event.metaKey || event.ctrlKey || onButton) return;
      if (event.key === 'Backspace') setTyped(prev => prev.slice(0, -1));
      else if (event.key.length === 1) setTyped(prev => (prev + event.key).slice(-28));
    }
    function release(event: KeyboardEvent) {
      const code = ON_FN.includes(event.code) ? 'Fn' : event.code;
      setDown(prev => (event.code.startsWith('Meta') ? [] : prev.filter(held => held !== code)));
    }
    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
    };
  }, [part]);

  function tap(code: string) {
    const key = KEYS.find(k => k.code === code);
    setDown(prev => [...prev, code]);
    window.setTimeout(() => setDown(prev => prev.filter(x => x !== code)), 130);
    if (code === 'Space') setTyped(prev => \`\${prev} \`.slice(-28));
    else if (code === 'Backspace') setTyped(prev => prev.slice(0, -1));
    else if (key?.label.length === 1 && !key.code.startsWith('Arrow')) setTyped(prev => (prev + key.label.toLowerCase()).slice(-28));
  }

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
  }

  const all = useMemo(() => [...mine, ...REVIEWS], [mine]);
  const counts = [5, 4, 3, 2, 1].map(n => ({n, count: SILENT[n] + all.filter(r => r.stars === n).length}));
  const total = counts.reduce((sum, x) => sum + x.count, 0);
  const mean = Math.round((counts.reduce((sum, x) => sum + x.n * x.count, 0) / total) * 10) / 10;
  const listed = all
    .filter(r => (band === null || r.stars === band) && (onlyKind === 'all' || r.kind === onlyKind) && (!onlyPhotos || r.scene))
    .sort((a, b) => Number(b.isMine ?? false) - Number(a.isMine ?? false) || (sort === 'recent' ? a.days - b.days : sort === 'low' ? a.stars - b.stars : b.helpful - a.helpful));
  const isFiltered = band !== null || onlyKind !== 'all' || onlyPhotos;
  const photo = REVIEWS.find(r => r.id === photoId) ?? null;
  const days = Math.round(140 / (1 + light * 0.145));

  function clear() {
    setBand(null);
    setOnlyKind('all');
    setOnlyPhotos(false);
  }

  return (
    <div ref={rootRef} {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.mini)}>
                <Photo shot={DESK} dyes={c.dyes} />
              </div>
              <div>
                <div {...stylex.props(s.name)}>Tessera 75</div>
                {isPhone && <div {...stylex.props(s.quiet, s.num)}>$189</div>}
              </div>
              <nav aria-label="On this page" {...stylex.props(s.jumps)}>
                {PARTS.map(p => {
                  const isOn = p.id === part;
                  return (
                    <button key={p.id} type="button" aria-current={isOn ? 'true' : undefined} onClick={() => jump(p.id)} {...stylex.props(s.jump, isOn && s.jumpOn)}>
                      {p.name}
                    </button>
                  );
                })}
              </nav>
              <div {...stylex.props(s.push)} />
              {!isPhone && (
                <span {...stylex.props(s.num)}>
                  {c.name}, {kind.name} switches, <span {...stylex.props(s.strong)}>$189</span>
                </span>
              )}
              <Button
                label={cart > 0 ? \`In cart, \${cart}\` : 'Add to cart'}
                variant="primary"
                size="lg"
                icon={cart > 0 ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
                onClick={() => {
                  setCart(n => n + 1);
                  toast({body: \`Tessera 75 in \${c.name} with \${kind.name} switches is in your cart\`, uniqueID: 'cart', collisionBehavior: 'overwrite'});
                }}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <section id="board" {...stylex.props(s.hero)}>
              <div {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.heroTop)}>
                  <h1 {...stylex.props(s.h1)}>Go on, type.</h1>
                  <p {...stylex.props(s.lede)}>A 75 percent keyboard in solid aluminium. 63 keys, one brass knob, and nothing inside that you cannot take out.</p>
                </div>
                <div {...stylex.props(s.board)}>
                  <Board c={c} alt={\`Tessera 75 in \${c.name}\`} down={down} onPress={tap} turn={typed.length * 14} />
                </div>
                <div {...stylex.props(s.heroFoot)}>
                  <div {...stylex.props(s.colors)} role="group" aria-label="Color">
                    {COLOR_IDS.map(id => {
                      const isOn = id === colorId;
                      return (
                        <button key={id} type="button" aria-pressed={isOn} onClick={() => setColorId(id)} {...stylex.props(s.color, isOn && s.colorOn)}>
                          <span {...stylex.props(s.chip(COLORS[id].body, COLORS[id].pop))} />
                          {COLORS[id].name}
                        </button>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.typed)} aria-live="off">
                    {typed || <span {...stylex.props(s.quiet)}>{isPhone ? 'Tap a key' : 'Use your own keyboard'}</span>}
                  </div>
                </div>
              </div>
            </section>

            <section id="layers" {...stylex.props(s.section)}>
              <div {...stylex.props(s.split)}>
                <div {...stylex.props(s.art)}>
                  <Exploded c={c} lift={lift} picked={picked} />
                  <div {...stylex.props(s.artFoot)}>
                    <Slider label="Lift the layers apart" isLabelHidden min={0} max={100} value={lift} onChange={setLift} valueDisplay="none" />
                  </div>
                </div>
                <div>
                  <h2 {...stylex.props(s.h2)}>Seven layers, eight screws</h2>
                  <div {...stylex.props(s.layers)}>
                    {LAYERS.map(layer => {
                      const isOn = layer.id === picked;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => {
                            setPicked(layer.id);
                            if (lift < 40) setLift(70);
                          }}
                          {...stylex.props(s.layer, isOn && s.layerOn)}
                        >
                          <span {...stylex.props(s.strong)}>{layer.name}</span>
                          <span {...stylex.props(s.quiet, s.num)}>{layer.weight}</span>
                          {isOn && <span {...stylex.props(s.layerText)}>{layer.text}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section id="switches" {...stylex.props(s.section)}>
              <div {...stylex.props(s.split)}>
                <div {...stylex.props(s.bench)}>
                  <SwitchCut kind={kind} travel={travel} />
                  <ForceChart id={kindId} travel={travel} />
                  <div {...stylex.props(s.benchFoot)}>
                    <Slider label="Push the key down" min={0} max={4} step={0.1} value={travel} onChange={setTravel} valueDisplay="text" formatValue={v => \`\${v.toFixed(1)} mm\`} />
                  </div>
                </div>
                <div>
                  <h2 {...stylex.props(s.h2)}>Pick how it pushes back</h2>
                  <div style={{marginBlock: 20}}>
                    <SegmentedControl label="Switch" value={kindId} onChange={value => setKindId(value as SwitchId)} layout="fill" size="lg">
                      {SWITCH_IDS.map(id => (
                        <SegmentedControlItem key={id} value={id} label={SWITCHES[id].name} />
                      ))}
                    </SegmentedControl>
                  </div>
                  <p {...stylex.props(s.prose)}>{kind.text}</p>
                  <dl {...stylex.props(s.facts)}>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Weight here</dt>
                      <dd {...stylex.props(s.fact)}>{Math.round(kind.force(travel))} g</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Key press</dt>
                      <dd {...stylex.props(s.fact)}>{travel >= kind.contact ? 'Sent' : 'Not yet'}</dd>
                    </div>
                    <div>
                      <dt {...stylex.props(s.quiet)}>Sound</dt>
                      <dd {...stylex.props(s.fact)}>{kind.sound}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>

            <section id="light" {...stylex.props(s.dark)}>
              <div {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.boardDark)}>
                  <Board c={c} glow={glow} power={light / 100} />
                </div>
                <div {...stylex.props(s.darkRow)}>
                  <div>
                    <h2 {...stylex.props(s.h2)}>Light when you want it</h2>
                    <p {...stylex.props(s.prose, s.darkText)}>It turns off when you walk away, and comes back when a finger lands.</p>
                  </div>
                  <div>
                    <div {...stylex.props(s.meterRow)} style={{marginBottom: 8}}>
                      <span {...stylex.props(s.strong)}>Brightness</span>
                      <span {...stylex.props(s.num)}>{light === 0 ? 'Off' : \`\${light}%\`}</span>
                    </div>
                    <Slider label="Brightness" isLabelHidden min={0} max={100} step={5} value={light} onChange={setLight} valueDisplay="none" />
                    <div {...stylex.props(s.glows)} role="group" aria-label="Light color" style={{marginTop: 18}}>
                      {GLOWS.map(g => {
                        const isOn = g.color === glow;
                        return <button key={g.name} type="button" aria-label={g.name} title={g.name} aria-pressed={isOn} onClick={() => setGlow(g.color)} {...stylex.props(s.glow(g.color), s.glowRing, isOn && s.glowOn)} />;
                      })}
                    </div>
                  </div>
                  <div role="status">
                    <div {...stylex.props(s.days)}>{days} days</div>
                    <div {...stylex.props(s.darkText)}>between charges, at eight hours a day</div>
                  </div>
                </div>
              </div>
            </section>

            <section id="reviews" {...stylex.props(s.section)}>
              <h2 {...stylex.props(s.h2)}>Reviews</h2>
              <div {...stylex.props(s.reviews)}>
                <div {...stylex.props(s.summary)}>
                  <div>
                    <div {...stylex.props(s.mean)}>
                      <span {...stylex.props(s.days)}>{mean.toFixed(1)}</span>
                      <div>
                        <Stars value={mean} size={18} />
                        <div {...stylex.props(s.quiet, s.num)}>{total} ratings</div>
                      </div>
                    </div>
                    {counts.map(({n, count}) => {
                      const isOn = band === n;
                      const width = \`\${(count / total) * 100}%\`;
                      return (
                        <button key={n} type="button" aria-pressed={isOn} aria-label={\`\${n} stars, \${count} ratings\`} onClick={() => setBand(isOn ? null : n)} {...stylex.props(s.band, isOn && s.bandOn)}>
                          <span>{n}</span>
                          <span {...stylex.props(s.track)}>
                            <span {...stylex.props(s.fill(width))} />
                          </span>
                          <span {...stylex.props(s.quiet, s.end)}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.meters)}>
                    <Meter name="Sound" low="Silent" high="Loud" cells={[14, 27, 38, 16, 5]} />
                    <Meter name="Key weight" low="Light" high="Heavy" cells={[6, 21, 49, 19, 5]} />
                    <Meter name="Height at the front" low="Low" high="Tall" cells={[2, 9, 34, 41, 14]} />
                  </div>
                  <Button label={mine.length > 0 ? 'Thanks for your review' : 'Write a review'} variant="secondary" size="lg" isDisabled={mine.length > 0} icon={<Icon icon={PencilLineIcon} size="sm" />} onClick={() => setIsWriting(true)} />
                </div>

                <div>
                  <div {...stylex.props(s.photos)}>
                    {REVIEWS.filter(r => r.scene).map(r => (
                      <button key={r.id} type="button" aria-label={\`Open \${r.who}'s photo\`} onClick={() => setPhotoId(r.id)} {...stylex.props(s.photo)}>
                        <ReviewPhoto review={r} />
                      </button>
                    ))}
                  </div>
                  <div {...stylex.props(s.tools)}>
                    <Selector label="Sort" isLabelHidden options={SORTS} value={sort} onChange={setSort} width={150} />
                    <Selector label="Switch" isLabelHidden options={[{value: 'all', label: 'Any switch'}, ...SWITCH_IDS.map(id => ({value: id, label: SWITCHES[id].name}))]} value={onlyKind} onChange={setOnlyKind} width={136} />
                    <Switch label="With photos" size="sm" value={onlyPhotos} onChange={setOnlyPhotos} />
                    {isFiltered && <Button label={band ? \`Clear \${band} star filter\` : 'Clear filters'} variant="ghost" size="sm" onClick={clear} />}
                  </div>
                  {listed.length === 0 && <EmptyState isCompact icon={<Icon icon={SearchIcon} size="lg" />} title="No written reviews match" description="People left ratings here without a comment." actions={<Button label="Clear filters" variant="secondary" onClick={clear} />} />}
                  {listed.map(r => {
                    const hasVoted = voted.includes(r.id);
                    return (
                      <article key={r.id} {...stylex.props(s.review, r.isMine && s.mine)}>
                        <Stars value={r.stars} />
                        <div {...stylex.props(s.reviewTitle)}>{r.title}</div>
                        <p {...stylex.props(s.prose)}>{r.text}</p>
                        <div {...stylex.props(s.meta)}>
                          <span>{r.isMine ? \`\${r.who} (you)\` : r.who}</span>
                          {!r.isMine && (
                            <span {...stylex.props(s.verified)}>
                              <CheckIcon size={14} /> Bought here
                            </span>
                          )}
                          <span>
                            {COLORS[r.color].name}, {SWITCHES[r.kind].name}, {SOUND_WORDS[r.sound - 1].toLowerCase()}
                          </span>
                          <span>{ago(r.days)}</span>
                          {!r.isMine && <Button label={\`Helpful, \${r.helpful + (hasVoted ? 1 : 0)}\`} variant={hasVoted ? 'secondary' : 'ghost'} size="sm" aria-pressed={hasVoted} onClick={() => setVoted(prev => (hasVoted ? prev.filter(x => x !== r.id) : [...prev, r.id]))} />}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </LayoutContent>
        }
      />

      <Dialog isOpen={isWriting} onOpenChange={setIsWriting} width={isPhone ? 'calc(100vw - 24px)' : 480} padding={0} purpose="form" aria-label="Write a review">
        <div style={{padding: '16px 16px 0 20px'}}>
          <DialogHeader title="Write a review" subtitle={\`Tessera 75, \${c.name}, \${kind.name}\`} onOpenChange={setIsWriting} />
        </div>
        <ReviewForm
          kind={kindId}
          color={colorId}
          onClose={() => setIsWriting(false)}
          onSend={review => {
            setMine([review]);
            clear();
            setIsWriting(false);
            toast({body: 'Your review is posted'});
          }}
        />
      </Dialog>

      <Dialog isOpen={photo !== null} onOpenChange={isOpen => !isOpen && setPhotoId(null)} width={isPhone ? 'calc(100vw - 24px)' : 720} padding={0} aria-label="Photo from a review">
        {photo && (
          <div>
            <div {...stylex.props(s.shot)}>
              <ReviewPhoto review={photo} />
            </div>
            <div {...stylex.props(s.big)}>
              <div {...stylex.props(s.meterRow)}>
                <span {...stylex.props(s.reviewTitle)}>{photo.title}</span>
                <Button label="Close" variant="secondary" onClick={() => setPhotoId(null)} />
              </div>
              <div {...stylex.props(s.quiet)}>
                {photo.who}, {COLORS[photo.color].name} with {SWITCHES[photo.kind].name} switches
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

export default function ProductFeaturesReviews() {
  return (
    <ToastViewport position="bottomStart">
      <FeaturePage />
    </ToastViewport>
  );
}
`;export{e as default};