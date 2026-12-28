var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Norrby, a catalog of sixteen objects for the house.
 *
 * Frame: Layout height="fill". 64px header (mark, search, saved, bag) over one
 * scrolling page: a strip of departments, a filter bar that sticks, and the
 * grid. The first result takes a two by two place on wide screens.
 *
 * Every object is a crop of a studio photograph. The part that comes in more
 * than one finish is traced on the photograph, so picking a finish in the
 * filter bar dyes the wool, the glaze or the grille and leaves the light on it
 * alone. The outline each object fills is what "Measurements" draws on.
 *
 * Interaction contract:
 *   department, finish, price, stock, search   combine; counts ignore own group
 *   swatch on a tile        repaints that tile only
 *   plus on a tile          adds the finish shown to the bag
 *   tile                    opens the object; arrow keys step through results
 *   bag                     quantities, subtotal, and what is left to free delivery
 *
 * Responsive contract:
 *   >=1100px  four columns, first result 2x2
 *   >=720px   three columns, first result 2x2
 *   <720px    two columns, first result full width; search moves to its own
 *             row; departments and finishes scroll sideways inside their strip
 *
 * Fixture policy: fixed prices and stock, no clock. Photographs ship with the
 * site under public/images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToastViewport, useToast} from '@astryxdesign/core/Toast';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  MinusIcon,
  PlusIcon,
  RulerIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from 'lucide-react';

type FinishId = 'oak' | 'walnut' | 'clay' | 'honey' | 'sage' | 'bone' | 'ink';

const FINISHES: Record<FinishId, {name: string; hex: string}> = {
  oak: {name: 'Oak', hex: '#CF9F68'},
  walnut: {name: 'Walnut', hex: '#80543A'},
  clay: {name: 'Clay', hex: '#BC5C3D'},
  honey: {name: 'Honey', hex: '#CBA045'},
  sage: {name: 'Sage', hex: '#7F9378'},
  bone: {name: 'Bone', hex: '#E9DFCE'},
  ink: {name: 'Ink', hex: '#3D434B'},
};

const FINISH_IDS = Object.keys(FINISHES) as FinishId[];

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  boucle: {luma: 179, d: 'M371 450 333 451 291 463 280 472 274 481 271 496 274 545 290 590 300 609 298 615 302 623 309 629 316 627 333 635 364 632 377 627 401 612 400 495 391 465zM251 368 238 397 238 447 240 450 244 451 249 447 295 443 343 431 385 431 407 442 425 463 423 468 425 476 431 482 435 495 434 522 437 668 451 671 478 673 539 668 570 662 579 662 587 664 594 658 633 652 650 643 657 642 670 636 680 625 688 612 695 606 697 602 698 557 696 554 696 548 682 520 667 507 636 494 589 488 538 489 535 486 534 473 536 468 532 464 529 439 524 430 523 420 519 415 512 397 504 383 469 349 457 344 450 343 438 337 430 337 422 332 359 328 305 334 273 347 264 357z'},
  sofa: {luma: 68, d: 'M275 474 273 478 272 496 269 501 273 507 273 524 267 529 267 532 272 536 272 545 267 550 264 559 265 585 263 591 267 597 267 610 279 658 281 660 403 660 460 652 509 648 511 646 510 639 502 633 498 633 492 625 485 621 478 621 450 604 446 604 442 612 432 617 420 628 415 625 416 618 414 617 411 626 403 633 399 633 395 636 391 636 387 633 376 635 373 632 371 592 365 553 360 537 347 514 348 509 356 503 356 496 354 494 344 496 336 490 337 502 334 505 331 505 326 496 326 489 316 470 303 465 288 464zM244 451 244 455 246 456 266 447 278 445 297 447 309 450 337 473 352 475 366 482 379 481 387 483 398 489 403 487 413 487 435 496 450 508 459 524 464 545 466 573 469 579 538 573 539 568 534 560 534 552 539 548 552 545 576 544 579 547 578 554 581 553 581 548 584 545 620 547 626 552 624 564 637 566 640 564 659 563 662 561 683 562 685 560 680 556 680 553 683 550 688 553 689 559 716 558 718 556 717 551 720 548 726 548 731 543 734 543 739 548 748 548 753 553 761 551 777 552 782 549 800 550 841 547 848 552 860 541 860 452 858 450 797 442 793 448 796 459 796 469 799 474 798 482 795 485 788 485 779 479 764 476 754 464 751 464 745 472 741 473 737 470 731 470 727 466 725 448 728 443 727 417 729 410 727 408 710 411 688 409 683 400 574 402 514 396 511 398 479 402 404 406 295 404 272 400 267 403 264 412 264 425 267 434 266 446 247 448z'},
  glaze: {luma: 120, d: 'M613 397 611 399 611 418 603 426 575 446 559 473 554 498 560 557 572 590 594 619 624 628 665 631 717 629 750 621 767 598 783 557 786 503 772 455 751 431 730 421 726 417 725 399 723 397z'},
  grille: {luma: 168, d: 'M298 218 297 483 303 490 315 492 750 512 758 506 761 230 755 222 729 220 305 212zM697 429 713 429 724 434 734 444 739 455 739 471 734 482 724 492 713 497 697 497 686 492 676 482 671 471 671 455 676 444 686 434z'},
  bottle: {luma: 139, d: 'M388 23 376 30 376 53 374 63 363 91 352 108 348 118 344 147 339 164 339 181 345 203 355 224 357 236 361 242 434 243 453 184 453 148 441 105 425 79 416 57 416 35 420 29 420 25 412 23z'},
  pot: {luma: 92, d: 'M385 533 381 541 381 550 386 558 386 567 382 581 378 587 376 602 374 605 373 653 382 693 393 721 400 732 401 744 398 749 405 752 408 756 409 767 616 767 616 762 630 735 634 723 634 716 639 707 639 697 646 691 653 669 653 657 655 654 655 610 653 600 647 589 641 571 641 558 647 549 646 538 630 528 591 520 565 519 561 523 560 533 546 550 538 550 535 547 535 537 529 531 529 525 535 519 535 516 530 514 521 517 521 532 525 537 525 542 517 553 512 553 509 550 509 547 502 541 505 525 502 512 487 516 488 519 494 523 493 538 489 545 481 545 478 542 479 533 471 518 447 518 415 522 409 527 395 528 392 531z'},
  nest: {luma: 110, d: 'M345 364 346 376 357 401 373 416 376 424 380 428 394 429 411 434 458 433 473 424 476 417 480 413 487 411 490 405 500 396 499 389 506 378 514 380 558 380 576 366 582 368 590 385 605 397 631 400 638 395 666 397 685 371 688 362 688 353 682 345 665 340 650 338 609 338 600 340 597 337 599 319 596 314 588 308 562 304 498 304 495 306 483 307 473 315 472 330 474 339 471 342 456 340 401 340 377 343 350 351 347 355 348 359z'},
  mugs: {luma: 143, d: 'M474 377 474 414 478 429 486 444 498 453 504 455 544 457 556 455 563 451 576 434 578 428 581 399 581 385 579 379 581 377 595 385 602 397 601 407 598 412 583 421 582 427 584 429 590 429 599 425 608 416 612 405 612 395 609 386 599 375 590 371 584 371 580 376 574 371 542 374 480 371zM757 386 747 375 738 371 732 371 729 374 722 370 700 371 692 374 629 373 624 378 626 424 629 436 641 452 648 456 666 459 701 456 732 430 747 425 756 416 760 405 760 395zM460 388 449 375 440 371 431 371 426 367 396 371 346 370 332 368 327 370 323 375 323 410 326 422 334 437 349 450 407 450 412 448 428 429 443 428 449 425 458 416 462 405zM435 381 445 385 452 397 450 409 445 415 438 419 433 419 431 417 433 383z'},
  linen: {luma: 139, d: 'M1027 199 1018 181 1014 177 986 180 915 194 849 189 782 193 773 197 759 213 756 220 756 226 760 237 764 242 798 248 827 260 873 291 880 293 921 251 1007 243 1016 240 1020 235z'},
  throw: {luma: 105, d: 'M239 465 236 473 239 484 236 493 231 499 232 507 226 518 226 526 230 531 224 537 224 541 228 544 232 544 235 548 226 552 225 562 235 575 238 575 243 569 247 571 248 587 252 590 259 592 266 586 265 577 267 567 264 558 266 551 271 546 270 497 273 489 273 476 281 471 288 463 299 463 307 469 314 468 317 471 319 480 324 485 327 492 327 504 330 507 344 500 351 504 343 511 343 513 348 515 352 519 352 522 362 532 380 583 380 594 374 631 376 634 383 634 385 636 383 642 386 645 394 646 396 640 400 636 406 635 411 630 419 630 433 616 439 614 448 606 455 606 458 603 457 598 437 578 437 575 439 573 463 573 465 571 466 564 463 556 461 533 451 510 435 497 413 488 396 489 374 480 364 482 354 476 344 476 335 473 320 459 314 456 309 449 301 449 298 445 291 447 278 446 267 448z'},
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

// ============= CATALOG =============

type DeptId = 'lighting' | 'seating' | 'tables' | 'vessels' | 'kitchen' | 'textiles';

const CATALOG: [number, number] = [1024, 768];
const WIDE: [number, number] = [1280, 720];

const SHOTS = {
  lounge: {file: 'catalog/ecom-chair-nordic', size: CATALOG, x: 0.455, y: 0.66, zoom: 1.22, part: 'boucle'},
  lamp: {file: 'catalog/ecom-lamp-ceramic', size: CATALOG, x: 0.655, y: 0.47, zoom: 1.14, part: 'glaze'},
  vase: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.335, y: 0.2, zoom: 2.3, part: 'bottle'},
  dining: {file: 'catalog/ecom-table-oak', size: CATALOG, x: 0.5, y: 0.5, zoom: 1},
  sofa: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.43, y: 0.72, zoom: 1.08, part: 'sofa'},
  speaker: {file: 'catalog/life-hardware-speaker', size: WIDE, x: 0.482, y: 0.5, zoom: 1, part: 'grille'},
  bowls: {file: 'catalog/ecom-table-oak', size: CATALOG, x: 0.505, y: 0.49, zoom: 1.9, part: 'nest'},
  cane: {file: 'catalog/ecom-table-oak', size: CATALOG, x: 0.9, y: 0.62, zoom: 1.7},
  pour: {file: 'catalog/ecom-pourover', size: CATALOG, x: 0.6, y: 0.68, zoom: 1.4},
  planter: {file: 'catalog/smb-plants-monstera', size: CATALOG, x: 0.5, y: 0.5, zoom: 1, part: 'pot'},
  desk: {file: 'smb/smb-cpa-bookkeeping-firm', size: WIDE, x: 0.464, y: 0.42, zoom: 1.5},
  linens: {file: 'smb/smb-cpa-bookkeeping-firm', size: WIDE, x: 0.25, y: 0.7, zoom: 1.45},
  mugs: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.43, y: 0.57, zoom: 1.42, part: 'mugs'},
  throw: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.27, y: 0.72, zoom: 2.2, part: 'throw'},
  sideboard: {file: 'catalog/ecom-table-oak', size: CATALOG, x: 0.2, y: 0.24, zoom: 1.8},
  coffee: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.55, y: 0.86, zoom: 1.24},
} satisfies Record<string, Shot>;

type ShotId = keyof typeof SHOTS;

/** Departments are wide and short, so each picks its own height on the photograph. */
const DEPARTMENTS: {id: DeptId; name: string; shot: Shot; own: FinishId}[] = [
  {id: 'lighting', name: 'Lamps, audio', shot: {...SHOTS.lamp, y: 0.36, zoom: 1}, own: 'honey'},
  {id: 'seating', name: 'Seating', shot: {...SHOTS.lounge, x: 0.5, y: 0.67, zoom: 1}, own: 'bone'},
  {id: 'tables', name: 'Tables', shot: {...SHOTS.dining, y: 0.42}, own: 'walnut'},
  {id: 'vessels', name: 'Vases, pots', shot: {...SHOTS.vase, x: 0.42, y: 0.2, zoom: 1.5}, own: 'bone'},
  {id: 'kitchen', name: 'Kitchen', shot: {...SHOTS.mugs, y: 0.56, zoom: 1.4}, own: 'bone'},
  {id: 'textiles', name: 'Textiles', shot: {...SHOTS.linens, y: 0.7, zoom: 1.5}, own: 'bone'},
];

interface Product {
  id: string;
  name: string;
  maker: string;
  material: string;
  dept: DeptId;
  shot: ShotId;
  price: number;
  was?: number;
  finishes: FinishId[];
  /** The finish on the photograph itself, which needs no dye. */
  own?: FinishId;
  /** Units on hand; 0 means the note in \`back\` applies. */
  stock: number;
  back?: string;
  isNew?: boolean;
  /** Outline in photograph pixels: left, top, right, bottom. */
  box: [number, number, number, number];
  wide: number;
  tall: number;
  deep: number;
  text: string;
}

const PRODUCTS: Product[] = [
  {id: 'lounge', name: 'Halo lounge chair', maker: 'Fern & Frame', material: 'Wool boucle, white oak', dept: 'seating', shot: 'lounge', price: 890, finishes: ['bone', 'sage', 'clay', 'ink'], own: 'bone', stock: 14, isNew: true, box: [225, 333, 703, 716], wide: 82, tall: 71, deep: 84, text: 'Two bent oak loops carry a seat deep enough to sit sideways in. The covers zip off, and the seat cushion turns over.'},
  {id: 'lamp', name: 'Pleat table lamp', maker: 'Ferrow', material: 'Stoneware, pleated linen', dept: 'lighting', shot: 'lamp', price: 240, finishes: ['honey', 'sage', 'clay', 'ink'], own: 'honey', stock: 19, box: [428, 86, 909, 631], wide: 46, tall: 53, deep: 46, text: 'The linen shade is pleated by hand and softens the light to the color of late afternoon. Turn the neck to dim it.'},
  {id: 'vase', name: 'Shoulder vase', maker: 'Kiln House', material: 'Stoneware', dept: 'vessels', shot: 'vase', price: 86, finishes: ['bone', 'sage', 'clay', 'ink'], own: 'bone', stock: 32, box: [339, 24, 455, 243], wide: 15, tall: 28, deep: 15, text: 'Thrown on the wheel and fired in sawdust, so the smoke marks the shoulder of each one differently. Watertight, and heavy enough for branches.'},
  {id: 'speaker', name: 'Hearth speaker', maker: 'Osk', material: 'Aluminium, woven wool', dept: 'lighting', shot: 'speaker', price: 349, finishes: ['bone', 'sage', 'clay', 'ink'], own: 'bone', stock: 3, box: [275, 185, 945, 548], wide: 38, tall: 21, deep: 20, text: 'One solid case, one brass knob. The front is woven on the same looms as our throws and pulls off to wash.'},
  {id: 'sofa', name: 'Low sofa', maker: 'Fern & Frame', material: 'Washed linen, oak frame', dept: 'seating', shot: 'sofa', price: 865, was: 890, finishes: ['clay', 'sage', 'ink', 'bone'], own: 'clay', stock: 4, box: [262, 392, 862, 672], wide: 218, tall: 76, deep: 96, text: 'Low at the back so it can stand in the middle of a room. Loose covers in linen that gets better with every wash.'},
  {id: 'bowls', name: 'Nesting bowls, three', maker: 'Kiln House', material: 'Stoneware', dept: 'kitchen', shot: 'bowls', price: 74, finishes: ['bone', 'sage', 'clay', 'ink'], stock: 38, isNew: true, box: [345, 300, 690, 434], wide: 26, tall: 11, deep: 26, text: 'One for salad, one for dough, one for eggs. They stack into the space of the largest.'},
  {id: 'planter', name: 'Terrace planter', maker: 'Kiln House', material: 'Terracotta', dept: 'vessels', shot: 'planter', price: 58, finishes: ['clay', 'bone', 'sage', 'ink'], own: 'clay', stock: 41, box: [372, 525, 655, 762], wide: 30, tall: 27, deep: 30, text: 'Left unglazed inside so roots can breathe, with a hole and a saucer. Shown with a monstera, which we also sell.'},
  {id: 'dining', name: 'Long table', maker: 'Fern & Frame', material: 'Solid walnut', dept: 'tables', shot: 'dining', price: 880, finishes: ['walnut'], own: 'walnut', stock: 5, box: [150, 300, 880, 700], wide: 220, tall: 74, deep: 95, text: 'Four boards from one tree, joined so the grain runs through. Seats eight, or ten who like each other.'},
  {id: 'cane', name: 'Cane chairs, pair', maker: 'Fern & Frame', material: 'Oak, woven cane', dept: 'seating', shot: 'cane', price: 420, finishes: ['oak'], own: 'oak', stock: 8, box: [795, 280, 1018, 720], wide: 54, tall: 78, deep: 52, text: 'Woven by hand in one long strand, so there is no seam to give. Sold in twos.'},
  {id: 'pour', name: 'Pour over set', maker: 'Kiln House', material: 'Speckled stoneware, glass', dept: 'kitchen', shot: 'pour', price: 96, finishes: ['bone'], own: 'bone', stock: 27, box: [440, 283, 745, 742], wide: 15, tall: 24, deep: 12, text: 'A cone that drains in three minutes and a jug that holds two cups. The rim stays cool enough to lift.'},
  {id: 'desk', name: 'Clerk desk lamp', maker: 'Ferrow', material: 'Solid brass', dept: 'lighting', shot: 'desk', price: 195, was: 230, finishes: ['honey'], own: 'honey', stock: 11, box: [442, 116, 748, 495], wide: 32, tall: 41, deep: 22, text: 'The shade tips to put light on the page and not in your eyes. Left without lacquer, so it darkens as you use it.'},
  {id: 'coffee', name: 'Drift coffee table', maker: 'Osk', material: 'Travertine', dept: 'tables', shot: 'coffee', price: 560, finishes: ['bone'], own: 'bone', stock: 0, back: 'Back in March', box: [440, 548, 985, 716], wide: 128, tall: 34, deep: 62, text: 'A slab on two blocks, no bolts. The holes in the stone are left open and sealed against wine.'},
  {id: 'mugs', name: 'Speckled mugs, three', maker: 'Kiln House', material: 'Stoneware, 300 ml', dept: 'kitchen', shot: 'mugs', price: 64, finishes: ['bone', 'sage', 'clay', 'ink'], own: 'bone', stock: 52, box: [325, 362, 762, 458], wide: 12, tall: 9, deep: 9, text: 'The handle takes three fingers. Iron in the clay makes the specks, so no two match.'},
  {id: 'throw', name: 'Fringe throw', maker: 'Alba', material: 'Merino wool', dept: 'textiles', shot: 'throw', price: 129, finishes: ['bone', 'sage', 'honey', 'ink'], own: 'bone', stock: 27, box: [225, 445, 468, 652], wide: 130, tall: 180, deep: 1, text: 'A loose weave that traps warm air without the weight. Washed before it ships, so it will not shrink on you.'},
  {id: 'sideboard', name: 'Low sideboard', maker: 'Osk', material: 'Solid walnut', dept: 'tables', shot: 'sideboard', price: 795, finishes: ['walnut'], own: 'walnut', stock: 7, box: [4, 250, 408, 402], wide: 180, tall: 68, deep: 42, text: 'Six drawers on wooden runners, waxed twice a year. Low enough to hang a picture over.'},
  {id: 'linens', name: 'Table linens, five', maker: 'Alba', material: 'Washed linen', dept: 'textiles', shot: 'linens', price: 98, finishes: ['bone'], own: 'bone', stock: 0, back: 'Back in April', box: [40, 392, 582, 608], wide: 50, tall: 70, deep: 1, text: 'Heavy cloths that need no iron. Five to a set, because one is always in the wash.'},
];

/** What to dye the photograph, if anything. */
const dyeOf = (own: FinishId | undefined, finish: FinishId) => (finish === own ? null : FINISHES[finish].hex);

const byId = (id: string) => PRODUCTS.find(p => p.id === id) as Product;
const money = (value: number) => \`$\${value.toLocaleString('en-US')}\`;
const PRICE_MAX = 900;
const PRICE_STEP = 100;
const FREE_DELIVERY = 600;

type Sort = 'featured' | 'low' | 'high' | 'new';

const SORTS = [
  {value: 'featured', label: 'Featured'},
  {value: 'new', label: 'Newest'},
  {value: 'low', label: 'Price, low to high'},
  {value: 'high', label: 'Price, high to low'},
];

// ============= STYLES =============

const VARS = {
  '--norr': 'light-dark(#8C3F22, #F0A88A)',
  '--norr-on': 'light-dark(#FFFFFF, #2A1209)',
  '--norr-soft': 'light-dark(rgba(140, 63, 34, 0.1), rgba(240, 168, 138, 0.16))',
  '--wall': 'light-dark(#F1ECE4, #34322F)',
  '--chip': 'light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 26, 0.86))',
  '--page': 'light-dark(#FFFFFF, #18181A)',
} as CSSProperties;

const MID = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--page)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  grow: {flexGrow: 1, minWidth: 0},

  header: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, columnGap: {default: 24, [PHONE]: 4}, rowGap: 10, width: '100%', minHeight: 64, paddingBlock: {default: 0, [PHONE]: 12}},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-family-heading)', fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em', flexGrow: {default: 0, [PHONE]: 1}},
  searchBox: {flexGrow: 1, maxWidth: {default: 440, [PHONE]: 'none'}, order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  push: {flexGrow: {default: 1, [PHONE]: 0}},
  count: {display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, paddingInline: 6, borderRadius: 10, backgroundColor: 'var(--norr)', color: 'var(--norr-on)', fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  page: {maxWidth: 1480, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}, paddingBottom: 72},

  strip: {display: 'grid', gridAutoFlow: 'column', gridAutoColumns: {default: 'minmax(0, 1fr)', [MID]: '148px', [PHONE]: '116px'}, gap: {default: 12, [PHONE]: 8}, paddingTop: {default: 20, [PHONE]: 16}, overflowX: {default: 'visible', [MID]: 'auto'}, scrollbarWidth: 'none', paddingBlockEnd: 4, marginInline: {default: 0, [MID]: -32, [PHONE]: -16}, paddingInline: {default: 0, [MID]: 32, [PHONE]: 16}},
  dept: {'--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.05'}, [CALM]: '1'}, display: 'flex', flexDirection: 'column', gap: 8, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 14, outline: RING, outlineOffset: 2},
  deptArt: {position: 'relative', display: 'block', height: {default: 104, [PHONE]: 76}, borderRadius: 14, backgroundColor: 'var(--wall)'},
  deptOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 4px var(--norr)'},
  deptName: {display: 'flex', justifyContent: 'space-between', gap: 6, paddingInline: 2, fontWeight: 500, whiteSpace: 'nowrap'},
  deptText: {overflow: 'hidden', textOverflow: 'ellipsis'},

  bar: {position: 'sticky', top: 0, zIndex: 5, display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [MID]: 'wrap'}, columnGap: 20, rowGap: 10, paddingBlock: 14, marginTop: 14, marginInline: -8, paddingInline: 8, backgroundColor: 'var(--page)'},
  barTitle: {display: 'flex', alignItems: 'baseline', gap: 10, flexGrow: 1, minWidth: 0, width: {default: 'auto', [PHONE]: '100%'}},
  swatches: {display: 'flex', alignItems: 'center', gap: 6, paddingBlock: 3},
  swatchHit: {display: 'grid', placeItems: 'center', width: 32, height: 32, padding: 0, borderWidth: 0, borderRadius: 16, backgroundColor: 'transparent', cursor: 'pointer', outline: RING, outlineOffset: 1},
  swatch: (color: string) => ({width: 22, height: 22, borderRadius: 11, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14), inset 0 0 0 2px rgba(255, 255, 255, 0.12)'}),
  swatchOn: {boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.14), 0 0 0 2px var(--page), 0 0 0 4px var(--color-text-primary)'},
  controls: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: {default: 12, [PHONE]: 8}},
  pop: {width: 296, padding: 18},
  popHead: {display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontWeight: 600},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 64, marginInline: 10},
  histo: (height: string) => ({flexGrow: 1, flexBasis: 0, height, minHeight: 2, borderRadius: '4px 4px 0 0'}),
  histoIn: {backgroundColor: 'var(--norr)'},
  histoOut: {backgroundColor: 'var(--color-border-emphasized)'},

  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [MID]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 20, [PHONE]: 12}, rowGap: {default: 32, [PHONE]: 24}, gridAutoFlow: 'dense', paddingTop: 4},
  tile: {'--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.04'}, [CALM]: '1'}, position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0},
  lead: {gridColumn: 'span 2', gridRow: {default: 'span 2', [PHONE]: 'auto'}},
  stage: {position: 'relative', display: 'block', width: '100%', aspectRatio: '1 / 1', padding: 0, borderWidth: 0, borderRadius: {default: 18, [PHONE]: 14}, overflow: 'hidden', backgroundColor: 'var(--wall)', cursor: 'pointer', outline: RING, outlineOffset: 2},
  stageLead: {aspectRatio: {default: 'auto', [PHONE]: '1 / 1'}, flexGrow: 1, minHeight: 0},
  note: {position: 'absolute', top: {default: 12, [PHONE]: 8}, insetInlineStart: {default: 12, [PHONE]: 8}, height: 28, display: 'flex', alignItems: 'center', paddingInline: 10, borderRadius: 14, backgroundColor: 'var(--chip)', color: 'var(--norr)', fontWeight: 600, fontSize: '0.8125rem', pointerEvents: 'none'},
  heart: {position: 'absolute', top: {default: 8, [PHONE]: 4}, insetInlineEnd: {default: 8, [PHONE]: 4}, display: 'grid', placeItems: 'center', width: 40, height: 40, padding: 0, borderWidth: 0, borderRadius: 20, backgroundColor: {default: 'var(--chip)', [HOVER]: {default: 'var(--chip)', ':hover': 'var(--page)'}}, color: 'var(--color-text-primary)', cursor: 'pointer', outline: RING},
  heartOn: {color: 'var(--norr)'},
  text: {display: 'flex', gap: 10, alignItems: 'flex-start'},
  name: {fontSize: '0.9375rem', fontWeight: 600, overflowWrap: 'anywhere'},
  line: {display: 'flex', flexWrap: 'wrap', columnGap: 8},
  was: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  dots: {display: 'flex', marginInlineStart: -5, marginTop: 4},
  dotHit: {display: 'grid', placeItems: 'center', width: 24, height: 28, padding: 0, borderWidth: 0, backgroundColor: 'transparent', cursor: 'pointer', borderRadius: 8, outline: RING},
  dot: (color: string) => ({width: 14, height: 14, borderRadius: 7, backgroundColor: color, boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.16), inset 0 0 0 1.5px rgba(255, 255, 255, 0.14)'}),
  dotOn: {boxShadow: '0 0 0 2px var(--page), 0 0 0 3.5px var(--color-text-primary)'},
  add: {display: 'grid', placeItems: 'center', flexShrink: 0, width: 40, height: 40, padding: 0, borderWidth: 1, borderStyle: 'solid', borderColor: {default: 'var(--color-border-emphasized)', [HOVER]: {default: 'var(--color-border-emphasized)', ':hover': 'var(--color-text-primary)'}}, borderRadius: 20, backgroundColor: 'transparent', color: 'var(--color-text-primary)', cursor: 'pointer', outline: RING, outlineOffset: 2, transitionProperty: 'background-color, border-color', transitionDuration: {default: '140ms', [CALM]: '0ms'}},
  addOn: {backgroundColor: 'var(--norr)', borderColor: 'var(--norr)', color: 'var(--norr-on)'},
  addOff: {opacity: 0.35, cursor: 'not-allowed'},

  look: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1.1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'}},
  lookArt: {position: 'relative', aspectRatio: {default: 'auto', [PHONE]: '1 / 0.92'}, minHeight: {default: 540, [PHONE]: 0}, backgroundColor: 'var(--wall)', overflow: 'hidden'},
  lookNav: {position: 'absolute', top: 14, insetInlineStart: 14, display: 'flex', gap: 2, padding: 2, borderRadius: 20, backgroundColor: 'var(--chip)'},
  lookBody: {display: 'flex', flexDirection: 'column', gap: 18, padding: {default: 28, [PHONE]: 20}},
  lookClose: {position: 'absolute', top: 14, insetInlineEnd: 14, zIndex: 2},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '23px'},
  facts: {display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 20, rowGap: 6, margin: 0},
  fact: {margin: 0},
  buy: {display: 'flex', alignItems: 'center', gap: 12, marginTop: 'auto'},
  stepper: {display: 'flex', alignItems: 'center', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-emphasized)', borderRadius: 20, height: 36, paddingInline: 2, flexShrink: 0},
  qty: {minWidth: 22, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  bag: {display: 'flex', flexDirection: 'column', height: '100%'},
  bagList: {flexGrow: 1, overflowY: 'auto', paddingInline: 20},
  bagRow: {display: 'flex', gap: 14, paddingBlock: 14, borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  bagArt: {position: 'relative', width: 84, height: 84, borderRadius: 12, overflow: 'hidden', flexShrink: 0, backgroundColor: 'var(--wall)'},
  bagMeta: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8},
  bagFoot: {padding: 20, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', display: 'flex', flexDirection: 'column', gap: 14},
  track: {height: 6, borderRadius: 3, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', marginTop: 8},
  fill: (width: string) => ({height: '100%', width, borderRadius: 3, backgroundColor: 'var(--norr)', transitionProperty: 'width', transitionDuration: '240ms'}),
  total: {display: 'flex', justifyContent: 'space-between', fontSize: '1.0625rem', fontWeight: 600},
});

// ============= PIECES =============

function NorrbyMark() {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" style={{display: 'block', flexShrink: 0}}>
      <path d="M3 25 V13 A11 11 0 0 1 14 2 V25z" fill="var(--norr)" />
      <path d="M14 25 A11 11 0 0 0 25 14 V3 H14z" fill="var(--norr)" opacity="0.45" />
    </svg>
  );
}

/** Lines and numbers drawn on the outline of one object, sized to the crop so they read the same on every tile. */
function Measures({product, isTall}: {product: Product; isTall: boolean}) {
  const shot: Shot = SHOTS[product.shot];
  const [w, h] = shot.size;
  const [x0, y0, x1, y1] = product.box;
  const u0 = h / shot.zoom / 240;
  const u = isTall ? u0 * 0.55 : u0;
  // The part of the photograph on show: a square tile, or a taller stage drawn at twice the size.
  const across = (isTall ? 0.84 : 1) * 240 * u0;
  const edge = 12 * u;
  const left = Math.min(Math.max(w * shot.x - across / 2, 0), w - across);
  const top = Math.min(Math.max(h * shot.y - 120 * u0, 0), h - 240 * u0);
  const below = Math.min(y1 + edge, top + 240 * u0 - edge);
  const right = Math.min(x1 + edge, left + across - edge);
  const cx = (Math.max(x0, left) + Math.min(x1, left + across)) / 2;
  const cy = (y0 + y1) / 2;
  const lines = \`M\${x0} \${below} H\${x1} M\${x0} \${below - 4 * u} v\${8 * u} M\${x1} \${below - 4 * u} v\${8 * u} M\${right} \${y0} V\${y1} M\${right - 4 * u} \${y0} h\${8 * u} M\${right - 4 * u} \${y1} h\${8 * u}\`;
  const label = {fontSize: 9.5 * u, fontWeight: 600, fill: '#FFFFFF', fontFamily: 'var(--font-family-body)'} as const;
  const pill = {width: 42 * u, height: 16 * u, rx: 8 * u, fill: 'rgba(28, 20, 15, 0.88)'} as const;
  return (
    <g fill="none">
      <path d={lines} stroke="rgba(28, 20, 15, 0.55)" strokeWidth={3 * u} strokeLinecap="round" />
      <path d={lines} stroke="#FFFFFF" strokeWidth={1.2 * u} strokeLinecap="round" />
      <g transform={\`translate(\${cx} \${below})\`}>
        <rect x={-21 * u} y={-8 * u} {...pill} />
        <text y={3.4 * u} textAnchor="middle" style={label}>
          {product.wide} cm
        </text>
      </g>
      <g transform={\`translate(\${right} \${cy}) rotate(-90)\`}>
        <rect x={-21 * u} y={-8 * u} {...pill} />
        <text y={3.4 * u} textAnchor="middle" style={label}>
          {product.tall} cm
        </text>
      </g>
    </g>
  );
}

function Scene({product, finish, isMeasured = false, isTall = false}: {product: Product; finish: FinishId; isMeasured?: boolean; isTall?: boolean}) {
  return (
    <Photo shot={SHOTS[product.shot]} dye={dyeOf(product.own, finish)} alt={\`\${product.name} in \${FINISHES[finish].name.toLowerCase()}\`}>
      {isMeasured && <Measures product={product} isTall={isTall} />}
    </Photo>
  );
}

function Quantity({value, onChange, label}: {value: number; onChange: (next: number) => void; label: string}) {
  return (
    <div {...stylex.props(s.stepper)} role="group" aria-label={label}>
      <IconButton label="One less" variant="ghost" size="sm" isDisabled={value <= 1} icon={<Icon icon={MinusIcon} size="xsm" />} onClick={() => onChange(value - 1)} />
      <span {...stylex.props(s.qty)}>{value}</span>
      <IconButton label="One more" variant="ghost" size="sm" isDisabled={value >= 9} icon={<Icon icon={PlusIcon} size="xsm" />} onClick={() => onChange(value + 1)} />
    </div>
  );
}

function Finishes({ids, value, onPick, isLarge = false}: {ids: FinishId[]; value: FinishId; onPick: (id: FinishId) => void; isLarge?: boolean}) {
  return (
    <div {...stylex.props(isLarge ? s.swatches : s.dots)}>
      {ids.map(id => {
        const isOn = id === value;
        return (
          <button key={id} type="button" aria-label={FINISHES[id].name} aria-pressed={isOn} title={FINISHES[id].name} onClick={() => onPick(id)} {...stylex.props(isLarge ? s.swatchHit : s.dotHit)}>
            {isLarge ? <span {...stylex.props(s.swatch(FINISHES[id].hex), isOn && s.swatchOn)} /> : <span {...stylex.props(s.dot(FINISHES[id].hex), isOn && s.dotOn)} />}
          </button>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

interface BagLine {
  id: string;
  finish: FinishId;
  qty: number;
}

function Storefront() {
  const isPhone = useMediaQuery('(max-width: 719px)');
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [dept, setDept] = useState<DeptId | 'all'>('all');
  const [finish, setFinish] = useState<FinishId | null>(null);
  const [range, setRange] = useState<[number, number]>([0, PRICE_MAX]);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState<Sort>('featured');
  const [isMeasured, setIsMeasured] = useState(false);
  const [painted, setPainted] = useState<Record<string, FinishId>>({});
  const [saved, setSaved] = useState<string[]>(['vase']);
  const [onlySaved, setOnlySaved] = useState(false);
  const [bag, setBag] = useState<BagLine[]>([{id: 'bowls', finish: 'sage', qty: 1}]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isPriceOpen, setIsPriceOpen] = useState(false);
  const [lookId, setLookId] = useState<string | null>(null);
  const [lookQty, setLookQty] = useState(1);

  /** Applies every filter but the ones named, so a group can count itself. */
  const pick = (skip: {dept?: boolean; price?: boolean}) =>
    PRODUCTS.filter(p => {
      const words = \`\${p.name} \${p.maker} \${p.material}\`.toLowerCase();
      return (
        words.includes(query.trim().toLowerCase()) &&
        (skip.dept || dept === 'all' || p.dept === dept) &&
        (finish === null || p.finishes.includes(finish)) &&
        (skip.price || (p.price >= range[0] && p.price <= range[1])) &&
        (!inStock || p.stock > 0) &&
        (!onlySaved || saved.includes(p.id))
      );
    });

  const results = useMemo(() => {
    const list = pick({});
    if (sort === 'low') return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') return [...list].sort((a, b) => b.price - a.price);
    if (sort === 'new') return [...list].sort((a, b) => Number(b.isNew ?? false) - Number(a.isNew ?? false));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, dept, finish, range, inStock, sort, onlySaved, saved]);

  const forDept = pick({dept: true});
  const forPrice = pick({price: true});
  const bins = Array.from({length: PRICE_MAX / PRICE_STEP}, (_, i) => forPrice.filter(p => p.price >= i * PRICE_STEP && p.price < (i + 1) * PRICE_STEP).length);
  const tallest = Math.max(1, ...bins);
  const isPriced = range[0] > 0 || range[1] < PRICE_MAX;
  const isFiltered = query !== '' || dept !== 'all' || finish !== null || isPriced || inStock || onlySaved;

  const shown = (p: Product): FinishId => (finish && p.finishes.includes(finish) ? finish : painted[p.id] ?? p.finishes[0]);
  const bagCount = bag.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = bag.reduce((sum, line) => sum + line.qty * byId(line.id).price, 0);
  const look = lookId ? byId(lookId) : null;
  const lookIndex = results.findIndex(p => p.id === lookId);
  const heading = onlySaved ? 'Saved' : dept === 'all' ? 'All objects' : DEPARTMENTS.find(d => d.id === dept)?.name ?? '';

  function clear() {
    setQuery('');
    setDept('all');
    setFinish(null);
    setRange([0, PRICE_MAX]);
    setInStock(false);
    setOnlySaved(false);
  }

  function paint(id: string, next: FinishId) {
    setPainted(prev => ({...prev, [id]: next}));
    // The page-wide finish would hide this choice, so it gives way.
    if (finish !== null && finish !== next) setFinish(null);
  }

  function addToBag(p: Product, qty: number) {
    const tone = shown(p);
    setBag(prev => {
      const hit = prev.find(line => line.id === p.id && line.finish === tone);
      return hit ? prev.map(line => (line === hit ? {...line, qty: Math.min(9, line.qty + qty)} : line)) : [...prev, {id: p.id, finish: tone, qty}];
    });
    toast({body: \`\${p.name} in \${FINISHES[tone].name.toLowerCase()} is in your bag\`, uniqueID: 'bag', collisionBehavior: 'overwrite'});
  }

  function setQty(line: BagLine, qty: number) {
    setBag(prev => prev.map(l => (l.id === line.id && l.finish === line.finish ? {...l, qty} : l)));
  }

  function toggleSaved(id: string) {
    setSaved(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function openLook(id: string) {
    setLookQty(1);
    setLookId(id);
  }

  function step(by: number) {
    if (results.length === 0) return;
    const next = (Math.max(lookIndex, 0) + by + results.length) % results.length;
    openLook(results[next].id);
  }

  const pricePanel = (
    <div {...stylex.props(s.pop)}>
      <div {...stylex.props(s.popHead)}>
        <span>Price</span>
        <span {...stylex.props(s.num)}>
          {money(range[0])} to {money(range[1])}
        </span>
      </div>
      <div {...stylex.props(s.bars)} aria-hidden="true">
        {bins.map((n, i) => {
          const isIn = (i + 1) * PRICE_STEP > range[0] && i * PRICE_STEP < range[1];
          const height = \`\${(n / tallest) * 100}%\`;
          return <span key={i} {...stylex.props(s.histo(height), isIn ? s.histoIn : s.histoOut)} />;
        })}
      </div>
      <Slider label="Price range" isLabelHidden min={0} max={PRICE_MAX} step={25} value={range} onChange={setRange} valueDisplay="none" formatValue={money} />
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={VARS}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0} style={{paddingInline: isPhone ? 16 : 32, backgroundColor: 'var(--page)'}}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <NorrbyMark />
                Norrby
              </div>
              <div {...stylex.props(s.searchBox)}>
                <TextInput label="Search objects" isLabelHidden size="lg" startIcon={SearchIcon} placeholder="Search lamps, chairs, stoneware" value={query} onChange={setQuery} hasClear />
              </div>
              <div {...stylex.props(s.push)} />
              <Button label={\`Saved, \${saved.length}\`} variant={onlySaved ? 'secondary' : 'ghost'} size="lg" icon={<Icon icon={HeartIcon} size="sm" />} isIconOnly={isPhone} aria-pressed={onlySaved} onClick={() => setOnlySaved(v => !v)}>
                {isPhone ? undefined : \`Saved \${saved.length}\`}
              </Button>
              <Button label={\`Bag, \${bagCount}\`} variant="ghost" size="lg" icon={<Icon icon={ShoppingBagIcon} size="sm" />} endContent={<span {...stylex.props(s.count)}>{bagCount}</span>} onClick={() => setIsBagOpen(true)}>
                {isPhone ? '' : 'Bag'}
              </Button>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div {...stylex.props(s.page)}>
              <div {...stylex.props(s.strip)} role="group" aria-label="Departments">
                {DEPARTMENTS.map(d => {
                  const isOn = dept === d.id;
                  const n = forDept.filter(p => p.dept === d.id).length;
                  return (
                    <button key={d.id} type="button" aria-pressed={isOn} onClick={() => setDept(isOn ? 'all' : d.id)} {...stylex.props(s.dept)}>
                      <span {...stylex.props(s.deptArt, isOn && s.deptOn)}>
                        <Photo shot={d.shot} dye={dyeOf(d.own, finish ?? d.own)} />
                      </span>
                      <span {...stylex.props(s.deptName)}>
                        <span {...stylex.props(s.deptText)}>{d.name}</span>
                        <span {...stylex.props(s.quiet, s.num)}>{n}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div {...stylex.props(s.bar)}>
                <div {...stylex.props(s.barTitle)}>
                  <Heading level={1}>{heading}</Heading>
                  <span {...stylex.props(s.quiet, s.num)} role="status">
                    {results.length} of {PRODUCTS.length}
                  </span>
                  {isFiltered && <Button label="Clear filters" variant="ghost" size="sm" onClick={clear} />}
                </div>
                <div {...stylex.props(s.swatches)} role="group" aria-label="Show everything in one finish">
                  {FINISH_IDS.map(id => {
                    const isOn = finish === id;
                    return (
                      <button key={id} type="button" aria-label={\`Show in \${FINISHES[id].name.toLowerCase()}\`} title={FINISHES[id].name} aria-pressed={isOn} onClick={() => setFinish(isOn ? null : id)} {...stylex.props(s.swatchHit)}>
                        <span {...stylex.props(s.swatch(FINISHES[id].hex), isOn && s.swatchOn)} />
                      </button>
                    );
                  })}
                </div>
                <div {...stylex.props(s.controls)}>
                  <Popover label="Price" isOpen={isPriceOpen} onOpenChange={setIsPriceOpen} padding={0} placement="below" content={pricePanel}>
                    <Button label="Price" variant="secondary" endContent={<Icon icon={ChevronDownIcon} size="xsm" />}>
                      {isPriced ? \`\${money(range[0])} to \${money(range[1])}\` : 'Price'}
                    </Button>
                  </Popover>
                  <Button label="Measurements" variant={isMeasured ? 'primary' : 'secondary'} aria-pressed={isMeasured} icon={<Icon icon={RulerIcon} size="sm" color="inherit" />} isIconOnly={isPhone} onClick={() => setIsMeasured(v => !v)} />
                  <Selector label="Sort" isLabelHidden options={SORTS} value={sort} onChange={value => setSort(value as Sort)} width={isPhone ? 116 : 176} />
                  <Switch label="In stock" size="sm" value={inStock} onChange={setInStock} />
                </div>
              </div>

              {results.length === 0 ? (
                <EmptyState
                  icon={<Icon icon={SearchIcon} size="lg" />}
                  title="Nothing fits all of that"
                  description="Try another finish or a wider price range."
                  actions={<Button label="Clear filters" variant="primary" onClick={clear} />}
                />
              ) : (
                <div {...stylex.props(s.grid)}>
                  {results.map((p, i) => {
                    const tone = shown(p);
                    const isLead = i === 0 && results.length > 2;
                    const isSaved = saved.includes(p.id);
                    const isIn = bag.some(line => line.id === p.id && line.finish === tone);
                    const isOut = p.stock === 0;
                    const note = p.back ?? (p.stock <= 3 ? \`\${p.stock} left\` : p.isNew ? 'New' : p.was ? \`Save \${money(p.was - p.price)}\` : null);
                    return (
                      <article key={p.id} {...stylex.props(s.tile, isLead && s.lead)}>
                        <button type="button" aria-label={\`Look at \${p.name}\`} onClick={() => openLook(p.id)} {...stylex.props(s.stage, isLead && s.stageLead)}>
                          <Scene product={p} finish={tone} isMeasured={isMeasured} isTall={isLead && !isPhone} />
                        </button>
                        {note && <span {...stylex.props(s.note)}>{note}</span>}
                        <button type="button" aria-label={isSaved ? \`Remove \${p.name} from saved\` : \`Save \${p.name}\`} aria-pressed={isSaved} onClick={() => toggleSaved(p.id)} {...stylex.props(s.heart, isSaved && s.heartOn)}>
                          <HeartIcon size={18} fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                        <div {...stylex.props(s.text)}>
                          <div {...stylex.props(s.grow)}>
                            <div {...stylex.props(s.name)}>{p.name}</div>
                            <div {...stylex.props(s.line)}>
                              <span {...stylex.props(s.num)}>{money(p.price)}</span>
                              {p.was && <span {...stylex.props(s.was, s.num)}>{money(p.was)}</span>}
                              {!isPhone && <span {...stylex.props(s.quiet)}>{p.material}</span>}
                            </div>
                            <Finishes ids={p.finishes} value={tone} onPick={id => paint(p.id, id)} />
                          </div>
                          <button type="button" disabled={isOut} aria-label={isOut ? \`\${p.name} is sold out\` : \`Add \${p.name} to bag\`} onClick={() => addToBag(p, 1)} {...stylex.props(s.add, isIn && s.addOn, isOut && s.addOff)}>
                            <Icon icon={isIn ? CheckIcon : PlusIcon} size="sm" color="inherit" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />

      <Dialog
        isOpen={look !== null}
        onOpenChange={isOpen => !isOpen && setLookId(null)}
        width={isPhone ? 'calc(100vw - 24px)' : 920}
        padding={0}
        aria-label={look?.name ?? 'Object'}
        onKeyDown={event => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        {look && (
          <div {...stylex.props(s.look)}>
            <div {...stylex.props(s.lookArt)}>
              <Scene product={look} finish={shown(look)} isMeasured isTall={!isPhone} />
              <div {...stylex.props(s.lookNav)}>
                <IconButton label="Previous object" variant="secondary" icon={<Icon icon={ChevronLeftIcon} size="sm" />} onClick={() => step(-1)} />
                <IconButton label="Next object" variant="secondary" icon={<Icon icon={ChevronRightIcon} size="sm" />} onClick={() => step(1)} />
              </div>
            </div>
            <div {...stylex.props(s.lookBody)}>
              <div {...stylex.props(s.lookClose)}>
                <IconButton label="Close" variant="secondary" icon={<Icon icon={XIcon} size="sm" />} onClick={() => setLookId(null)} />
              </div>
              <div style={{paddingInlineEnd: 44}}>
                <Heading level={2}>{look.name}</Heading>
                <div {...stylex.props(s.quiet)}>
                  {look.maker}, {look.material.toLowerCase()}
                </div>
              </div>
              <div {...stylex.props(s.line, s.name)} style={{fontSize: '1.25rem'}}>
                <span {...stylex.props(s.num)}>{money(look.price)}</span>
                {look.was && <span {...stylex.props(s.was, s.num)}>{money(look.was)}</span>}
              </div>
              <p {...stylex.props(s.prose)}>{look.text}</p>
              <div>
                <div {...stylex.props(s.strong)}>{FINISHES[shown(look)].name}</div>
                <div style={{marginInlineStart: -5}}>
                  <Finishes isLarge ids={look.finishes} value={shown(look)} onPick={id => paint(look.id, id)} />
                </div>
              </div>
              <dl {...stylex.props(s.facts)}>
                <dt {...stylex.props(s.quiet)}>Size</dt>
                <dd {...stylex.props(s.fact, s.num)}>
                  {look.wide} × {look.deep} × {look.tall} cm
                </dd>
                <dt {...stylex.props(s.quiet)}>Stock</dt>
                <dd {...stylex.props(s.fact)}>{look.back ?? \`\${look.stock} ready to ship\`}</dd>
                <dt {...stylex.props(s.quiet)}>Returns</dt>
                <dd {...stylex.props(s.fact)}>60 days, we collect it</dd>
              </dl>
              <div {...stylex.props(s.buy)}>
                {look.stock > 0 && <Quantity label="Quantity" value={lookQty} onChange={next => setLookQty(Math.min(next, look.stock))} />}
                <Button label={look.stock > 0 ? \`Add to bag, \${money(look.price * lookQty)}\` : 'Sold out'} variant="primary" size="lg" width="100%" isDisabled={look.stock === 0} onClick={() => addToBag(look, lookQty)} />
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
            {bag.length === 0 && <EmptyState isCompact icon={<Icon icon={ShoppingBagIcon} size="lg" />} title="Your bag is empty" description="Use the plus on any object to add it." />}
            {bag.map(line => {
              const p = byId(line.id);
              return (
                <div key={\`\${line.id}-\${line.finish}\`} {...stylex.props(s.bagRow)}>
                  <div {...stylex.props(s.bagArt)}>
                    <Scene product={p} finish={line.finish} />
                  </div>
                  <div {...stylex.props(s.grow)}>
                    <div style={{display: 'flex', justifyContent: 'space-between', gap: 8}}>
                      <span {...stylex.props(s.strong)}>{p.name}</span>
                      <span {...stylex.props(s.num)}>{money(p.price * line.qty)}</span>
                    </div>
                    <div {...stylex.props(s.quiet)}>{FINISHES[line.finish].name}</div>
                    <div {...stylex.props(s.bagMeta)}>
                      <Quantity label={\`Quantity of \${p.name}\`} value={line.qty} onChange={qty => setQty(line, qty)} />
                      <Button label="Remove" variant="ghost" size="sm" onClick={() => setBag(prev => prev.filter(l => l !== line))} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div {...stylex.props(s.bagFoot)}>
            <div>
              <span>{subtotal >= FREE_DELIVERY ? 'Delivery is free on this order' : \`\${money(FREE_DELIVERY - subtotal)} more for free delivery\`}</span>
              <div {...stylex.props(s.track)}>
                <div {...stylex.props(s.fill(\`\${Math.min(100, (subtotal / FREE_DELIVERY) * 100)}%\`))} />
              </div>
            </div>
            <div {...stylex.props(s.total)}>
              <span>Subtotal</span>
              <span {...stylex.props(s.num)}>{money(subtotal)}</span>
            </div>
            <Button label="Go to checkout" variant="primary" size="lg" width="100%" isDisabled={bag.length === 0} onClick={() => toast({body: 'Checkout would open here'})} />
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export default function StorefrontBrowse() {
  return (
    <ToastViewport position="bottomStart">
      <Storefront />
    </ToastViewport>
  );
}
`;export{e as default};