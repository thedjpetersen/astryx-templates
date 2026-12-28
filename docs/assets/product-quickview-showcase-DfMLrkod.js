var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Vega, eight pieces for winter, and three ways to look at one quickly.
 *
 * Frame: Layout height="fill". A 60px header (mark, bag) over one scrolling
 * page: a title row with the three-way switch, then the grid.
 *
 * One quick look, three containers. "In place" opens a full-width row under
 * the piece you picked and keeps the page readable. "Drawer" has no scrim, so
 * the grid stays live and picking another piece swaps the drawer. "Dialog"
 * takes over. The contents and the choices you made are the same in all three.
 *
 * Interaction contract:
 *   piece               opens it; picking it again closes it
 *   left, right, Esc    previous piece, next piece, close
 *   color               dyes the photograph in the grid and in the quick look
 *   size                shows chest or waist and length; sold out offers email
 *   add to bag          needs a size; the bag counts up and the look stays open
 *
 * Responsive contract:
 *   >=1040px  four columns, three beside an open drawer; quick look is
 *             photograph | choices | fabric
 *   >=720px   three columns; quick look is photograph | choices
 *   <720px    two columns; quick look stacks; drawer leaves a strip of grid
 *
 * Fixture policy: fixed stock and prices. Photographs ship with the site
 * under public/images; the cloth on each is traced, so a color changes the
 * cloth and leaves its folds, stitching and light alone.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {BellIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, PanelRightIcon, Rows3Icon, ShoppingBagIcon, SquareIcon, XIcon} from 'lucide-react';

// ============= COLOR =============

function mix(from: string, to: string, amount: number) {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const channel = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * amount);
  return \`rgb(\${channel(16)}, \${channel(8)}, \${channel(0)})\`;
}

const HUES = {
  camel: {name: 'Camel', hex: '#BD9162'},
  charcoal: {name: 'Charcoal', hex: '#50545B'},
  bordeaux: {name: 'Bordeaux', hex: '#863246'},
  oat: {name: 'Oat', hex: '#E6DCCB'},
  forest: {name: 'Forest', hex: '#476050'},
  mist: {name: 'Mist', hex: '#A5BACB'},
  rust: {name: 'Rust', hex: '#BC6040'},
  navy: {name: 'Navy', hex: '#394866'},
  butter: {name: 'Butter', hex: '#D9B66A'},
  indigo: {name: 'Indigo', hex: '#27324F'},
  olive: {name: 'Olive', hex: '#6A6A47'},
  saddle: {name: 'Saddle', hex: '#6E4229'},
} as const;

type HueId = keyof typeof HUES;

interface Tone {
  base: string;
  line: string;
}

function toneOf(id: HueId): Tone {
  const hex = HUES[id].hex;
  return {base: hex, line: mix(hex, '#17110F', 0.34)};
}

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  jacket: {luma: 79, d: 'M343 122 340 124 340 129 333 142 326 142 316 134 312 134 301 140 292 140 287 132 287 120 289 114 282 114 278 116 252 147 194 181 173 199 163 214 155 214 152 211 152 205 150 204 148 206 148 229 140 235 140 257 138 259 140 264 140 277 137 281 135 301 118 364 110 420 114 538 121 580 135 632 137 646 136 657 138 661 136 678 144 685 150 700 156 685 171 681 187 680 213 683 259 683 300 679 307 677 320 669 332 654 342 655 349 663 356 667 371 668 420 655 433 648 440 636 463 637 493 632 496 629 493 578 481 472 476 449 471 400 456 321 447 252 439 218 432 206 421 195 375 162 366 153z'},
  denim: {luma: 32, d: 'M826 660 823 648 814 633 788 632 785 629 785 612 788 609 813 608 815 603 813 601 785 602 782 599 772 576 758 566 754 566 749 570 724 572 613 570 593 574 581 585 584 614 578 619 578 629 574 634 574 640 580 644 580 653 583 658 583 671 589 676 607 676 619 679 691 678 722 680 732 678 813 678 825 671z'},
  pack: {luma: 78, d: 'M336 145 321 173 290 298 268 428 275 430 277 437 271 441 267 460 272 464 290 470 316 499 325 499 335 507 334 519 338 528 337 537 339 539 349 539 354 561 352 571 349 568 347 554 343 555 345 589 386 620 426 624 442 608 450 605 461 605 467 595 523 594 534 591 548 592 585 588 623 581 657 570 669 569 684 562 690 556 702 553 701 549 693 548 690 545 688 509 684 508 681 512 679 510 681 503 696 500 695 495 688 488 692 481 688 463 694 458 704 461 709 469 709 484 701 498 706 504 705 518 709 536 708 553 717 559 722 553 723 497 715 493 716 483 724 478 724 469 719 463 724 459 725 401 702 373 697 353 694 352 695 374 701 387 701 394 710 420 712 437 707 441 702 441 692 427 689 427 691 448 679 456 676 453 677 442 672 435 671 398 666 381 668 379 672 384 680 424 684 421 684 406 676 374 673 372 666 378 662 369 661 343 663 341 669 344 668 354 669 358 672 359 673 348 671 344 674 341 692 341 694 339 692 333 674 334 671 331 669 325 671 311 665 301 668 295 673 295 675 300 678 301 686 293 680 259 689 225 609 138 499 138 492 143 488 143 481 138 432 138 430 141 435 145 434 147 414 139zM536 525 545 533 565 529 570 531 570 570 568 576 561 583 557 583 541 570 542 562 536 560 533 556 535 551 534 527zM566 481 569 484 569 490 573 498 570 517 567 520 551 522 542 520 539 516 538 506 541 497 538 485 547 482 556 485 561 480zM484 467 491 469 497 483 506 488 507 511 505 516 496 523 490 520 483 501 481 470zM329 455 343 455 346 458 343 495 339 499 321 491 324 478 324 462zM524 354 533 358 547 357 554 354 559 357 561 383 575 445 575 453 571 461 565 464 559 472 551 471 535 476 530 471 530 452 533 451 546 457 548 450 541 432 535 401 532 397 528 399 525 396 523 380 530 377 530 372 527 371 524 376 522 374 521 358zM546 305 551 309 552 314 546 315 544 318 546 320 554 319 556 322 557 345 554 348 533 350 523 340 527 330 521 319 522 313 527 307zM501 281 503 283 502 313 498 325 499 342 494 391 494 446 500 454 501 460 498 464 486 461 483 457 488 452 487 390 492 382 492 377 489 374 489 350 493 334 496 284zM473 180 484 195 490 188 496 187 509 197 511 207 517 213 526 215 534 221 531 232 527 232 522 228 516 228 514 232 525 236 523 245 532 255 544 293 541 298 528 299 521 303 515 300 508 270 499 253 498 237 491 232 484 233 478 228 478 224 485 218 486 209 471 183zM593 170 607 183 619 181 634 198 641 212 653 218 658 226 654 239 674 284 672 288 666 288 659 293 654 291 651 280 635 248 631 233 623 230 614 221 619 209 592 175z'},
  strap: {luma: 36, d: 'M275 574 265 597 265 601 300 630 399 664 480 683 486 682 488 637 487 622 379 600 301 572 277 572zM451 79 424 101 414 121 414 125 504 139 562 161 610 195 612 195 616 191 644 151 648 147 652 147 661 152 676 184 684 293 686 376 690 379 696 379 704 382 724 396 724 444 712 457 699 468 663 466 660 469 645 500 613 558 613 561 639 589 644 591 698 600 746 598 769 609 774 609 799 596 846 539 894 462 927 374 929 365 934 312 911 276 877 246 875 242 868 200 865 191 839 163 762 150 758 146 746 114 740 108 713 89 621 66 543 53 490 58z'},
  throw: {luma: 105, d: 'M239 465 236 473 239 484 236 493 231 499 232 507 226 518 226 526 230 531 224 537 224 541 228 544 232 544 235 548 226 552 225 562 235 575 238 575 243 569 247 571 248 587 252 590 259 592 266 586 265 577 267 567 264 558 266 551 271 546 270 497 273 489 273 476 281 471 288 463 299 463 307 469 314 468 317 471 319 480 324 485 327 492 327 504 330 507 344 500 351 504 343 511 343 513 348 515 352 519 352 522 362 532 380 583 380 594 374 631 376 634 383 634 385 636 383 642 386 645 394 646 396 640 400 636 406 635 411 630 419 630 433 616 439 614 448 606 455 606 458 603 457 598 437 578 437 575 439 573 463 573 465 571 466 564 463 556 461 533 451 510 435 497 413 488 396 489 374 480 364 482 354 476 344 476 335 473 320 459 314 456 309 449 301 449 298 445 291 447 278 446 267 448z'},
  mugs: {luma: 143, d: 'M474 377 474 414 478 429 486 444 498 453 504 455 544 457 556 455 563 451 576 434 578 428 581 399 581 385 579 379 581 377 595 385 602 397 601 407 598 412 583 421 582 427 584 429 590 429 599 425 608 416 612 405 612 395 609 386 599 375 590 371 584 371 580 376 574 371 542 374 480 371zM757 386 747 375 738 371 732 371 729 374 722 370 700 371 692 374 629 373 624 378 626 424 629 436 641 452 648 456 666 459 701 456 732 430 747 425 756 416 760 405 760 395zM460 388 449 375 440 371 431 371 426 367 396 371 346 370 332 368 327 370 323 375 323 410 326 422 334 437 349 450 407 450 412 448 428 429 443 428 449 425 458 416 462 405zM435 381 445 385 452 397 450 409 445 415 438 419 433 419 431 417 433 383z'},
  glaze: {luma: 120, d: 'M613 397 611 399 611 418 603 426 575 446 559 473 554 498 560 557 572 590 594 619 624 628 665 631 717 629 750 621 767 598 783 557 786 503 772 455 751 431 730 421 726 417 725 399 723 397z'},
  boucle: {luma: 179, d: 'M371 450 333 451 291 463 280 472 274 481 271 496 274 545 290 590 300 609 298 615 302 623 309 629 316 627 333 635 364 632 377 627 401 612 400 495 391 465zM251 368 238 397 238 447 240 450 244 451 249 447 295 443 343 431 385 431 407 442 425 463 423 468 425 476 431 482 435 495 434 522 437 668 451 671 478 673 539 668 570 662 579 662 587 664 594 658 633 652 650 643 657 642 670 636 680 625 688 612 695 606 697 602 698 557 696 554 696 548 682 520 667 507 636 494 589 488 538 489 535 486 534 473 536 468 532 464 529 439 524 430 523 420 519 415 512 397 504 383 469 349 457 344 450 343 438 337 430 337 422 332 359 328 305 334 273 347 264 357z'},
} as const;

type PartId = keyof typeof OUTLINES;

/** One crop of one studio photograph: x and y are the point to center, zoom 1 is the whole frame. */
interface Shot {
  file: string;
  size: [number, number];
  x: number;
  y: number;
  zoom: number;
  part?: PartId;
}

const lightness = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
};
const gray = (value: number) => \`rgb(\${Math.round(value)}, \${Math.round(value)}, \${Math.round(value)})\`;

/** Dyes one traced part. The first pass scales it lighter or darker, so shadows stay black; the second sets the hue and keeps every fold and highlight. */
function Dye({part, hex}: {part: PartId; hex: string}) {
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
 * interest centered at any shape. \`dye\` recolors the traced part, and children
 * are drawn over the photograph in its own pixels.
 */
function Photo({shot, dye = null, alt = '', children}: {shot: Shot; dye?: string | null; alt?: string; children?: ReactNode}) {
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
        {((dye && shot.part) || children) && (
          <svg viewBox={\`0 0 \${w} \${h}\`} aria-hidden="true" {...stylex.props(ph.over)}>
            {dye && shot.part && <Dye part={shot.part} hex={dye} />}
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

type PieceId = 'jacket' | 'jean' | 'rucksack' | 'watch' | 'throw' | 'mugs' | 'lamp' | 'chair';

const CATALOG: [number, number] = [1024, 768];
const WIDE: [number, number] = [1280, 720];

/** Each piece on its photograph, and the color it was shot in, which needs no dye. */
const SHOTS: Record<PieceId, Shot & {own: HueId}> = {
  jacket: {file: 'catalog/ecom-jacket', size: CATALOG, x: 0.305, y: 0.52, zoom: 1.12, part: 'jacket', own: 'rust'},
  jean: {file: 'catalog/ecom-jacket', size: CATALOG, x: 0.69, y: 0.8, zoom: 2.15, part: 'denim', own: 'indigo'},
  rucksack: {file: 'catalog/ecom-backpack', size: CATALOG, x: 0.485, y: 0.49, zoom: 1.12, part: 'pack', own: 'olive'},
  watch: {file: 'catalog/ecom-fieldwatch', size: CATALOG, x: 0.555, y: 0.46, zoom: 1.08, part: 'strap', own: 'saddle'},
  throw: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.265, y: 0.75, zoom: 2.35, part: 'throw', own: 'oat'},
  mugs: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.42, y: 0.57, zoom: 1.5, part: 'mugs', own: 'oat'},
  lamp: {file: 'catalog/ecom-lamp-ceramic', size: CATALOG, x: 0.652, y: 0.5, zoom: 1.12, part: 'glaze', own: 'butter'},
  chair: {file: 'catalog/ecom-chair-nordic', size: CATALOG, x: 0.45, y: 0.72, zoom: 1.24, part: 'boucle', own: 'oat'},
};

// ============= CATALOG =============

interface Piece {
  id: PieceId;
  name: string;
  price: number;
  was?: number;
  hues: HueId[];
  sizes: string[];
  /** "hue size" pairs with none left, then with the number left. */
  out: string[];
  low: Record<string, number>;
  /** What the size changes, as [name, smallest, step] in cm. */
  measures: [string, number, number][];
  fit: string;
  text: string;
  fabric: [string, number][];
  care: string;
}

const LETTERS = ['XS', 'S', 'M', 'L', 'XL'];

const PIECES: Piece[] = [
  {id: 'jacket', name: 'Harbor chore jacket', price: 265, hues: ['rust', 'navy', 'forest', 'charcoal'], sizes: LETTERS, out: ['rust S', 'forest XL'], low: {'rust M': 2, 'charcoal XS': 1}, measures: [['Chest', 98, 6], ['Length', 70, 2]], fit: 'Cut wide. Take your usual size and it goes over a thick sweater.', text: 'Heavy cotton twill with four patch pockets, one of them exactly the size of a phone. It fades at the elbows first.', fabric: [['Cotton', 100]], care: 'Machine wash cold, inside out.'},
  {id: 'jean', name: 'Selvedge jean', price: 210, was: 260, hues: ['indigo', 'charcoal', 'bordeaux'], sizes: LETTERS, out: ['charcoal M'], low: {'indigo L': 1}, measures: [['Waist', 72, 5], ['Inside leg', 78, 1]], fit: 'High in the waist. Between sizes, go up.', text: 'Woven on a narrow loom, so the edge finishes itself. Turn the cuff once and you can see it.', fabric: [['Cotton', 99], ['Elastane', 1]], care: 'Wash it seldom. Cold, inside out, hang to dry.'},
  {id: 'rucksack', name: 'Market rucksack', price: 280, hues: ['olive', 'navy', 'bordeaux', 'charcoal'], sizes: ['One size'], out: ['bordeaux One size'], low: {'olive One size': 2}, measures: [['Width', 34, 0], ['Height', 48, 0]], fit: 'Holds a 16 inch laptop and dinner for four.', text: 'Waxed canvas that sheds rain, with leather at the straps and base, where bags like this usually give up.', fabric: [['Waxed cotton', 80], ['Leather', 20]], care: 'Wipe it down. Wax it again each spring.'},
  {id: 'watch', name: 'Field watch', price: 395, hues: ['saddle', 'charcoal', 'navy', 'forest'], sizes: ['36 mm', '39 mm', '42 mm'], out: ['navy 42 mm'], low: {'saddle 39 mm': 3}, measures: [['Across', 36, 3], ['Lug to lug', 43, 3]], fit: 'Sits flat under a cuff. Most people take the 39.', text: 'Brushed titanium on a strap cut from one piece of leather. It winds itself as you walk.', fabric: [['Titanium', 70], ['Leather', 30]], care: 'Service it every six years. Condition the strap each winter.'},
  {id: 'throw', name: 'Fringe throw', price: 165, hues: ['oat', 'mist', 'forest', 'charcoal'], sizes: ['One size'], out: ['mist One size'], low: {'oat One size': 4}, measures: [['Length', 180, 0], ['Width', 130, 0]], fit: 'Covers two people, or one person and a dog.', text: 'Woven slowly on old looms in the Borders, then brushed with thistles. Really.', fabric: [['Lambswool', 100]], care: 'Hand wash cold and dry it flat.'},
  {id: 'mugs', name: 'Speckled mugs, three', price: 64, hues: ['oat', 'rust', 'forest', 'navy'], sizes: ['One size'], out: [], low: {}, measures: [['Around', 28, 0], ['Height', 9, 0]], fit: 'Holds 300 ml. The handle takes three fingers.', text: 'Iron in the clay makes the specks, so no two match. They keep tea hot for longer than you would think.', fabric: [['Stoneware', 100]], care: 'Dishwasher, microwave, all of it.'},
  {id: 'lamp', name: 'Pleat table lamp', price: 240, hues: ['butter', 'mist', 'forest', 'charcoal'], sizes: ['One size'], out: ['mist One size'], low: {'forest One size': 2}, measures: [['Width', 46, 0], ['Height', 53, 0]], fit: 'Wants a table at least 40 cm deep.', text: 'A hand-pleated linen shade on a thrown base. It turns four in the afternoon in December into something you look forward to.', fabric: [['Stoneware', 75], ['Linen', 25]], care: 'Dust the pleats with a soft brush.'},
  {id: 'chair', name: 'Halo lounge chair', price: 890, hues: ['oat', 'forest', 'rust', 'charcoal'], sizes: ['One size'], out: ['rust One size'], low: {'oat One size': 1}, measures: [['Width', 82, 0], ['Height', 71, 0]], fit: 'Goes through any door wider than 72 cm.', text: 'Two bent oak loops and a seat deep enough to sit sideways in. The boucle cover zips off.', fabric: [['Wool', 60], ['White oak', 40]], care: 'Vacuum it. Dry clean the covers once a year.'},
];

function indexOfPiece(id: PieceId | null) {
  return PIECES.findIndex(p => p.id === id);
}

const byId = (id: PieceId) => PIECES.find(p => p.id === id) as Piece;
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;

type Mode = 'row' | 'drawer' | 'dialog';

// ============= STYLES =============

const VARS = {
  '--vega': 'light-dark(#7E2A40, #F1A9B9)',
  '--vega-on': 'light-dark(#FFFFFF, #35101B)',
  '--tile': 'light-dark(#F1EEE9, #2C2B2E)',
  '--panel': 'light-dark(#F7F5F1, #222124)',
  '--chip': 'light-dark(rgba(255, 255, 255, 0.92), rgba(23, 22, 24, 0.86))',
  '--page': 'light-dark(#FFFFFF, #171618)',
} as CSSProperties;

const MID = '@media (max-width: 1039px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const pop = stylex.keyframes({
  '0%': {transform: 'scale(1)'},
  '40%': {transform: 'scale(1.35)'},
  '100%': {transform: 'scale(1)'},
});
const open = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-10px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},

  header: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: 60},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.02em'},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--vega)', color: 'var(--vega-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  popped: {animationName: {default: pop, [CALM]: 'none'}, animationDuration: '320ms'},

  page: {maxWidth: 1440, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBottom: 72},
  top: {display: 'flex', alignItems: {default: 'center', [PHONE]: 'stretch'}, justifyContent: 'space-between', flexDirection: {default: 'row', [PHONE]: 'column'}, gap: 14, paddingBlock: {default: 24, [PHONE]: 18}},
  h1: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: '1.75rem', [PHONE]: '1.5rem'}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.02em'},

  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MID]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 28, [PHONE]: 22}},
  /** With the drawer docked, the page makes room so no piece sits under it. */
  docked: {paddingInlineEnd: 420},
  gridDocked: {gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'},
  tile: {display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0},
  stage: {'--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.04'}, [CALM]: '1'}, position: 'relative', display: 'block', width: '100%', aspectRatio: {default: '1 / 1.06', [PHONE]: '1 / 1.16'}, padding: 0, borderWidth: 0, borderRadius: {default: 18, [PHONE]: 14}, overflow: 'hidden', backgroundColor: 'var(--tile)', cursor: 'pointer', outline: RING, outlineOffset: 2},
  stageOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 4px var(--vega)'},
  sale: {position: 'absolute', top: {default: 12, [PHONE]: 8}, insetInlineStart: {default: 12, [PHONE]: 8}, height: 28, display: 'flex', alignItems: 'center', paddingInline: 10, borderRadius: 14, backgroundColor: 'var(--chip)', color: 'var(--vega)', fontWeight: 600, fontSize: '0.8125rem'},
  line: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, justifyContent: 'space-between', columnGap: 10},
  name: {fontSize: '0.9375rem', fontWeight: 600},
  was: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', marginInlineEnd: 6},
  dots: {display: 'flex', marginInlineStart: -5, marginTop: 2},
  dotHit: {display: 'grid', placeItems: 'center', width: 24, height: 28, padding: 0, borderWidth: 0, borderRadius: 8, backgroundColor: 'transparent', cursor: 'pointer', outline: RING},
  dot: (color: string) => ({width: 14, height: 14, borderRadius: 7, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.16), inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)'}),
  dotOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 3.5px var(--color-text-primary)'},

  row: {gridColumn: '1 / -1', position: 'relative', borderRadius: {default: 24, [PHONE]: 18}, backgroundColor: 'var(--panel)', scrollMarginBlock: 20, animationName: {default: open, [CALM]: 'none'}, animationDuration: '200ms'},
  notch: (left: string) => ({position: 'absolute', top: -9, left, width: 20, height: 20, marginLeft: -10, borderRadius: 4, backgroundColor: 'var(--panel)', transform: 'rotate(45deg)'}),

  look: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '340px minmax(0, 1fr) 280px', [MID]: '260px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 40, rowGap: 24, padding: {default: 28, [PHONE]: 16}},
  lookNarrow: {gridTemplateColumns: 'minmax(0, 1fr)', padding: {default: 20, [PHONE]: 16}},
  lookDialog: {gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}, padding: {default: 24, [PHONE]: 16}},
  lookArt: {position: 'relative', borderRadius: 18, overflow: 'hidden', backgroundColor: 'var(--tile)', aspectRatio: {default: '1 / 1.12', [PHONE]: '1 / 0.94'}, alignSelf: 'start'},
  lookArtNarrow: {aspectRatio: '1 / 0.86'},
  step: {position: 'absolute', bottom: 12, insetInlineStart: 12, display: 'flex', gap: 2, padding: 2, borderRadius: 20, backgroundColor: 'var(--chip)'},
  close: {position: 'absolute', top: {default: 16, [PHONE]: 24}, insetInlineEnd: {default: 16, [PHONE]: 24}, zIndex: 2},
  closeNarrow: {top: 28, insetInlineEnd: 28},
  choices: {display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0},
  lookName: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '1.5rem', lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.015em', paddingInlineEnd: 48},
  price: {fontSize: '1.0625rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  swatches: {display: 'flex', gap: 10, marginTop: 8},
  swatch: {width: 44, height: 44, padding: 0, borderWidth: 0, borderRadius: 14, overflow: 'hidden', cursor: 'pointer', outline: RING, outlineOffset: 5},
  swatchFill: (color: string) => ({backgroundColor: color}),
  ringOn: {boxShadow: '0 0 0 3px var(--panel), 0 0 0 5px var(--color-text-primary)'},
  sizes: {display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8},
  size: {minWidth: 52, height: 44, paddingInline: 14, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-secondary)'}}, borderRadius: 14, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer', outline: RING, outlineOffset: 2},
  sizeOut: {borderStyle: 'dashed', color: 'var(--color-text-secondary)', fontWeight: 400},
  sizeOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  hint: {minHeight: 20, marginTop: 8},
  error: {color: 'var(--color-text-error)'},
  buy: {marginTop: 'auto'},

  facts: {display: {default: 'flex', [MID]: 'none'}, flexDirection: 'column', gap: 20, paddingInlineStart: 28, paddingTop: 44, borderInlineStartWidth: 1, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border)'},
  factsShown: {display: 'flex', paddingInlineStart: 0, paddingTop: 0, borderInlineStartWidth: 0},
  factsWide: {display: 'grid', gridColumn: '1 / -1', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 24, paddingInlineStart: 0, paddingTop: {default: 20, [PHONE]: 0}, borderInlineStartWidth: 0, borderTopWidth: {default: 1, [PHONE]: 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  weave: {display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', marginBlock: 8},
  thread: (width: string, color: string) => ({width, backgroundColor: color}),
  measure: {display: 'flex', gap: 28},
  big: {fontSize: '1.375rem', lineHeight: '28px', fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums'},

  bag: {width: 'min(340px, calc(100vw - 32px))', padding: 16},
  bagRow: {display: 'grid', gridTemplateColumns: '56px 1fr auto', gap: 12, alignItems: 'center', paddingBlock: 8},
  bagArt: {position: 'relative', width: 56, height: 60, borderRadius: 10, backgroundColor: 'var(--tile)', overflow: 'hidden'},
  bagFoot: {display: 'flex', justifyContent: 'space-between', paddingBlock: 12, marginTop: 6, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontWeight: 600},
});

// ============= PIECES OF UI =============

function VegaMark() {
  return (
    <svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true" style={{display: 'block'}}>
      <path d="M2 3 H9 L13 14 L17 3 H24 L15.5 24 H10.5z" fill="var(--vega)" />
      <path d="M13 14 L17 3 H24 L15.5 24 H13z" fill="var(--page)" opacity="0.28" />
    </svg>
  );
}

function Cloth({id, hue}: {id: PieceId; hue: HueId}) {
  const shot = SHOTS[id];
  return <Photo shot={shot} dye={hue === shot.own ? null : HUES[hue].hex} alt={\`\${byId(id).name} in \${HUES[hue].name.toLowerCase()}\`} />;
}

interface LookProps {
  piece: Piece;
  hue: HueId;
  size: string | null;
  mode: Mode;
  hasError: boolean;
  isWaiting: boolean;
  onHue: (hue: HueId) => void;
  onSize: (size: string) => void;
  onAdd: () => void;
  onStep: (by: number) => void;
  onClose: () => void;
}

function QuickLook({piece, hue, size, mode, hasError, isWaiting, onHue, onSize, onAdd, onStep, onClose}: LookProps) {
  const isNarrow = mode === 'drawer';
  const isOut = size !== null && piece.out.includes(\`\${hue} \${size}\`);
  const left = size !== null ? piece.low[\`\${hue} \${size}\`] : undefined;
  const at = size === null ? Math.floor(piece.sizes.length / 2) : piece.sizes.indexOf(size);
  const tone = toneOf(hue);
  const hint = hasError ? 'Pick a size first' : isOut ? \`Sold out in \${HUES[hue].name.toLowerCase()}. Back in about three weeks.\` : left ? \`\${left} left\` : size ? 'In stock, ships today' : piece.fit;
  return (
    <div {...stylex.props(s.look, isNarrow && s.lookNarrow, mode === 'dialog' && s.lookDialog)}>
      <div {...stylex.props(s.close, isNarrow && s.closeNarrow)}>
        <IconButton label="Close" variant="secondary" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div {...stylex.props(s.lookArt, isNarrow && s.lookArtNarrow)}>
        <Cloth id={piece.id} hue={hue} />
        <div {...stylex.props(s.step)}>
          <IconButton label="Previous piece" variant="secondary" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => onStep(-1)} />
          <IconButton label="Next piece" variant="secondary" icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => onStep(1)} />
        </div>
      </div>

      <div {...stylex.props(s.choices)}>
        <div>
          <h2 {...stylex.props(s.lookName)}>{piece.name}</h2>
          <div {...stylex.props(s.price)}>
            {piece.was && <span {...stylex.props(s.was)}>{money(piece.was)}</span>}
            {money(piece.price)}
          </div>
        </div>
        <p {...stylex.props(s.prose)}>{piece.text}</p>
        <div>
          <span {...stylex.props(s.strong)}>{HUES[hue].name}</span>
          <div {...stylex.props(s.swatches)} role="group" aria-label="Color">
            {piece.hues.map(id => {
              const isOn = id === hue;
              return <button key={id} type="button" aria-label={HUES[id].name} aria-pressed={isOn} onClick={() => onHue(id)} {...stylex.props(s.swatch, s.swatchFill(HUES[id].hex), isOn && s.ringOn)} />;
            })}
          </div>
        </div>
        <div>
          <span {...stylex.props(s.strong)}>Size</span>
          <div {...stylex.props(s.sizes)} role="group" aria-label="Size">
            {piece.sizes.map(id => {
              const isOn = id === size;
              const isGone = piece.out.includes(\`\${hue} \${id}\`);
              return (
                <button key={id} type="button" aria-pressed={isOn} aria-label={isGone ? \`\${id}, sold out\` : id} onClick={() => onSize(id)} {...stylex.props(s.size, isGone && s.sizeOut, isOn && s.sizeOn)}>
                  {id}
                </button>
              );
            })}
          </div>
          <div role={hasError ? 'alert' : 'status'} {...stylex.props(s.hint, hasError ? s.error : s.quiet)}>
            {hint}
          </div>
        </div>
        <div {...stylex.props(s.buy)}>
          <Button
            label={isOut ? (isWaiting ? 'We will email you' : 'Email me when it is back') : 'Add to bag'}
            variant={isOut && isWaiting ? 'secondary' : 'primary'}
            size="lg"
            width="100%"
            icon={isOut ? <Icon icon={isWaiting ? CheckIcon : BellIcon} size="sm" color="inherit" /> : undefined}
            onClick={onAdd}
          />
        </div>
      </div>

      <div {...stylex.props(s.facts, isNarrow && s.factsShown, mode === 'dialog' && s.factsWide)}>
        <div>
          <span {...stylex.props(s.quiet)}>{size ? \`Measured flat, \${size}\` : \`Measured flat, \${piece.sizes[at]}\`}</span>
          <div {...stylex.props(s.measure)}>
            {piece.measures.map(([name, from, by]) => (
              <div key={name}>
                <div {...stylex.props(s.big)}>{from + by * at} cm</div>
                <div>{name}</div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <span {...stylex.props(s.quiet)}>Made of</span>
          <div {...stylex.props(s.weave)} aria-hidden="true">
            {piece.fabric.map(([name, share], i) => {
              const color = i === 0 ? tone.base : tone.line;
              return <span key={name} {...stylex.props(s.thread(\`\${share}%\`, color))} />;
            })}
          </div>
          {piece.fabric.map(([name, share]) => \`\${share}% \${name.toLowerCase()}\`).join(', ')}
        </div>
        <div>
          <span {...stylex.props(s.quiet)}>Care</span>
          <div>{piece.care}</div>
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

interface BagLine {
  id: PieceId;
  hue: HueId;
  size: string;
  qty: number;
}

function Lookbook() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const isMid = useMediaQuery('(max-width: 1039px)');
  const columns = isPhone ? 2 : isMid ? 3 : 4;
  const toast = useToast();
  const rowRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<Mode>('row');
  const [openId, setOpenId] = useState<PieceId | null>('jacket');
  const [hues, setHues] = useState<Partial<Record<PieceId, HueId>>>({});
  const [sizes, setSizes] = useState<Partial<Record<PieceId, string>>>({jacket: 'M'});
  const [errorId, setErrorId] = useState<PieceId | null>(null);
  const [waiting, setWaiting] = useState<string[]>([]);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);

  const at = indexOfPiece(openId);
  const piece = at < 0 ? null : PIECES[at];
  const hueOf = (p: Piece) => hues[p.id] ?? p.hues[0];
  const sizeOf = (p: Piece) => sizes[p.id] ?? (p.sizes.length === 1 ? p.sizes[0] : null);
  const count = bag.reduce((sum, l) => sum + l.qty, 0);
  const total = bag.reduce((sum, l) => sum + l.qty * byId(l.id).price, 0);
  /** The open row goes after the last piece on the picked piece's line. */
  const rowAfter = at < 0 ? -1 : Math.min(PIECES.length, (Math.floor(at / columns) + 1) * columns) - 1;

  function show(id: PieceId | null) {
    setErrorId(null);
    setOpenId(id);
    if (id && mode === 'row') window.requestAnimationFrame(() => rowRef.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'}));
  }

  function step(by: number) {
    if (at < 0) return;
    show(PIECES[(at + by + PIECES.length) % PIECES.length].id);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (openId === null || (event.target instanceof HTMLElement && event.target.closest('[role="radiogroup"]'))) return;
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'Escape' && mode === 'row') setOpenId(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function add(p: Piece) {
    const hue = hueOf(p);
    const size = sizeOf(p);
    if (size === null) {
      setErrorId(p.id);
      return;
    }
    const key = \`\${p.id} \${hue} \${size}\`;
    if (p.out.includes(\`\${hue} \${size}\`)) {
      setWaiting(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));
      return;
    }
    setBag(prev => {
      const hit = prev.find(l => l.id === p.id && l.hue === hue && l.size === size);
      return hit ? prev.map(l => (l === hit ? {...l, qty: l.qty + 1} : l)) : [...prev, {id: p.id, hue, size, qty: 1}];
    });
    toast({body: \`\${p.name}, \${HUES[hue].name.toLowerCase()}, \${size} is in your bag\`, uniqueID: 'bag', collisionBehavior: 'overwrite'});
  }

  const look = piece && (
    <QuickLook
      key={piece.id}
      piece={piece}
      hue={hueOf(piece)}
      size={sizeOf(piece)}
      mode={mode}
      hasError={errorId === piece.id}
      isWaiting={waiting.includes(\`\${piece.id} \${hueOf(piece)} \${sizeOf(piece)}\`)}
      onHue={hue => setHues(prev => ({...prev, [piece.id]: hue}))}
      onSize={size => {
        setErrorId(null);
        setSizes(prev => ({...prev, [piece.id]: size}));
      }}
      onAdd={() => add(piece)}
      onStep={step}
      onClose={() => show(null)}
    />
  );
  const isDocked = mode === 'drawer' && piece !== null && !isMid;
  const notchLeft = \`\${(((at % columns) + 0.5) / columns) * 100}%\`;

  const bagPanel = (
    <div {...stylex.props(s.bag)}>
      {bag.length === 0 ? (
        <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Nothing in your bag" description="Open a piece, pick a size, add it." />
      ) : (
        <>
          {bag.map(l => (
            <div key={\`\${l.id}\${l.hue}\${l.size}\`} {...stylex.props(s.bagRow)}>
              <div {...stylex.props(s.bagArt)}>
                <Cloth id={l.id} hue={l.hue} />
              </div>
              <div>
                <div {...stylex.props(s.strong)}>{byId(l.id).name}</div>
                <div {...stylex.props(s.quiet)}>
                  {HUES[l.hue].name}, {l.size}
                  {l.qty > 1 ? \`, \${l.qty} of them\` : ''}
                </div>
              </div>
              <IconButton label={\`Remove \${byId(l.id).name}\`} variant="ghost" size="sm" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setBag(prev => prev.filter(x => x !== l))} />
            </div>
          ))}
          <div {...stylex.props(s.bagFoot)}>
            <span>Total</span>
            <span {...stylex.props(s.num)}>{money(total)}</span>
          </div>
          <Button label="Go to checkout" variant="primary" width="100%" onClick={() => toast({body: 'Checkout would open here'})} />
        </>
      )}
    </div>
  );

  return (
    <div {...stylex.props(s.root, isDocked && s.docked)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <VegaMark />
                Vega
              </div>
              <Popover label="Bag" isOpen={isBagOpen} onOpenChange={setIsBagOpen} padding={0} placement="below" alignment="end" content={<div style={VARS}>{bagPanel}</div>}>
                <Button
                  label={\`Bag, \${count}\`}
                  variant="ghost"
                  size="lg"
                  icon={<Icon icon={ShoppingBagIcon} size="sm" />}
                  endContent={
                    <span key={count} {...stylex.props(s.count, count > 0 && s.popped)}>
                      {count}
                    </span>
                  }
                >
                  Bag
                </Button>
              </Popover>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.top)}>
                <h1 {...stylex.props(s.h1)}>Eight pieces for winter</h1>
                <SegmentedControl label="How a piece opens" value={mode} onChange={value => setMode(value as Mode)} layout={isPhone ? 'fill' : 'hug'}>
                  <SegmentedControlItem value="row" label="In place" icon={<Icon icon={Rows3Icon} size="sm" color="inherit" />} />
                  <SegmentedControlItem value="drawer" label="Drawer" icon={<Icon icon={PanelRightIcon} size="sm" color="inherit" />} />
                  <SegmentedControlItem value="dialog" label="Dialog" icon={<Icon icon={SquareIcon} size="sm" color="inherit" />} />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.grid, isDocked && s.gridDocked)}>
                {PIECES.flatMap((p, i) => {
                  const hue = hueOf(p);
                  const isOn = p.id === openId;
                  const tile = (
                    <article key={p.id} {...stylex.props(s.tile)}>
                      <button type="button" aria-label={\`Quick look at \${p.name}\`} aria-expanded={isOn} onClick={() => show(isOn ? null : p.id)} {...stylex.props(s.stage, isOn && s.stageOn)}>
                        <Cloth id={p.id} hue={hue} />
                        {p.was && <span {...stylex.props(s.sale)}>Save {money(p.was - p.price)}</span>}
                      </button>
                      <div>
                        <div {...stylex.props(s.line)}>
                          <span {...stylex.props(s.name)}>{p.name}</span>
                          <span {...stylex.props(s.num)}>
                            {p.was && !isPhone && <span {...stylex.props(s.was)}>{money(p.was)}</span>}
                            {money(p.price)}
                          </span>
                        </div>
                        <div {...stylex.props(s.dots)} role="group" aria-label={\`\${p.name} colors\`}>
                          {p.hues.map(id => {
                            const isHue = id === hue;
                            return (
                              <button key={id} type="button" aria-label={HUES[id].name} aria-pressed={isHue} title={HUES[id].name} onClick={() => setHues(prev => ({...prev, [p.id]: id}))} {...stylex.props(s.dotHit)}>
                                <span {...stylex.props(s.dot(HUES[id].hex), isHue && s.dotOn)} />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                  if (mode !== 'row' || i !== rowAfter) return [tile];
                  return [
                    tile,
                    <div key="row" ref={rowRef} role="region" aria-label={piece?.name} {...stylex.props(s.row)}>
                      <span {...stylex.props(s.notch(notchLeft))} />
                      {look}
                    </div>,
                  ];
                })}
              </div>
            </div>
          </LayoutContent>
        }
      />

      <Drawer isOpen={mode === 'drawer' && piece !== null} onOpenChange={isOpen => !isOpen && show(null)} label={piece?.name ?? 'Piece'} hasScrim={false} width={isPhone ? '88vw' : 420} padding={0} style={{['--panel' as string]: 'var(--color-background-surface)'}}>
        <div style={{height: '100%', overflowY: 'auto'}}>{mode === 'drawer' && look}</div>
      </Drawer>

      <Dialog isOpen={mode === 'dialog' && piece !== null} onOpenChange={isOpen => !isOpen && show(null)} width={isPhone ? 'calc(100vw - 24px)' : 820} padding={0} aria-label={piece?.name ?? 'Piece'} style={{['--panel' as string]: 'var(--color-background-surface)'}}>
        {mode === 'dialog' && look}
      </Dialog>
    </div>
  );
}

export default function ProductQuickviewShowcase() {
  return (
    <ToastViewport position="bottomStart">
      <Lookbook />
    </ToastViewport>
  );
}
`;export{e as default};