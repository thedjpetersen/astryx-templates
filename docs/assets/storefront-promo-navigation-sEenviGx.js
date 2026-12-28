var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Storefront Promo & Navigation — the front door of Cairn Supply, a shop for
 * the trail and the cabin at the end of it: offers, category menus, search, and a bag that all work together.
 *
 * Frame: LayoutHeader with an offer bar (36) over the store bar (64). Category
 * menus and search results open as one full-width sheet under it. LayoutContent
 * scrolls: photographic sale hero, category tiles, product shelf, two offers,
 * service facts. The bag is an end Drawer.
 *
 * Every menu link comes from the catalog, so each one leads to real products:
 * picking "Throws" or "Winter trips" filters the shelf and scrolls to it. Offer
 * codes apply from the offer bar, the offer tiles, or the bag, and only take
 * money off the category they are for.
 *
 * Responsive contract:
 * - >=1000px: categories sit in the store bar and open on hover, press, or
 *   arrow down.
 * - <1000px: categories move into a start Drawer that drills into each one, and
 *   search gets its own row.
 * - <=640px: products run two across, offers stack. Nothing pans sideways.
 *
 * Container policy: tiles for categories and products, two photographic
 * offer tiles, plain rows elsewhere.
 *
 * Fixture policy: eighteen products in integer cents. Photographs ship with the
 * site under public/images, with the cloth or glaze traced so one shot can
 * stand in for each color. The offer bar moves on a timer, stops on hover or focus, and never moves when
 * reduced motion is on.
 */

import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, MenuIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, SearchIcon, ShoppingBagIcon, XIcon} from 'lucide-react';

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  pack: {luma: 78, d: 'M336 145 321 173 290 298 268 428 275 430 277 437 271 441 267 460 272 464 290 470 316 499 325 499 335 507 334 519 338 528 337 537 339 539 349 539 354 561 352 571 349 568 347 554 343 555 345 589 386 620 426 624 442 608 450 605 461 605 467 595 523 594 534 591 548 592 585 588 623 581 657 570 669 569 684 562 690 556 702 553 701 549 693 548 690 545 688 509 684 508 681 512 679 510 681 503 696 500 695 495 688 488 692 481 688 463 694 458 704 461 709 469 709 484 701 498 706 504 705 518 709 536 708 553 717 559 722 553 723 497 715 493 716 483 724 478 724 469 719 463 724 459 725 401 702 373 697 353 694 352 695 374 701 387 701 394 710 420 712 437 707 441 702 441 692 427 689 427 691 448 679 456 676 453 677 442 672 435 671 398 666 381 668 379 672 384 680 424 684 421 684 406 676 374 673 372 666 378 662 369 661 343 663 341 669 344 668 354 669 358 672 359 673 348 671 344 674 341 692 341 694 339 692 333 674 334 671 331 669 325 671 311 665 301 668 295 673 295 675 300 678 301 686 293 680 259 689 225 609 138 499 138 492 143 488 143 481 138 432 138 430 141 435 145 434 147 414 139zM536 525 545 533 565 529 570 531 570 570 568 576 561 583 557 583 541 570 542 562 536 560 533 556 535 551 534 527zM566 481 569 484 569 490 573 498 570 517 567 520 551 522 542 520 539 516 538 506 541 497 538 485 547 482 556 485 561 480zM484 467 491 469 497 483 506 488 507 511 505 516 496 523 490 520 483 501 481 470zM329 455 343 455 346 458 343 495 339 499 321 491 324 478 324 462zM524 354 533 358 547 357 554 354 559 357 561 383 575 445 575 453 571 461 565 464 559 472 551 471 535 476 530 471 530 452 533 451 546 457 548 450 541 432 535 401 532 397 528 399 525 396 523 380 530 377 530 372 527 371 524 376 522 374 521 358zM546 305 551 309 552 314 546 315 544 318 546 320 554 319 556 322 557 345 554 348 533 350 523 340 527 330 521 319 522 313 527 307zM501 281 503 283 502 313 498 325 499 342 494 391 494 446 500 454 501 460 498 464 486 461 483 457 488 452 487 390 492 382 492 377 489 374 489 350 493 334 496 284zM473 180 484 195 490 188 496 187 509 197 511 207 517 213 526 215 534 221 531 232 527 232 522 228 516 228 514 232 525 236 523 245 532 255 544 293 541 298 528 299 521 303 515 300 508 270 499 253 498 237 491 232 484 233 478 228 478 224 485 218 486 209 471 183zM593 170 607 183 619 181 634 198 641 212 653 218 658 226 654 239 674 284 672 288 666 288 659 293 654 291 651 280 635 248 631 233 623 230 614 221 619 209 592 175z'},
  jacket: {luma: 79, d: 'M343 122 340 124 340 129 333 142 326 142 316 134 312 134 301 140 292 140 287 132 287 120 289 114 282 114 278 116 252 147 194 181 173 199 163 214 155 214 152 211 152 205 150 204 148 206 148 229 140 235 140 257 138 259 140 264 140 277 137 281 135 301 118 364 110 420 114 538 121 580 135 632 137 646 136 657 138 661 136 678 144 685 150 700 156 685 171 681 187 680 213 683 259 683 300 679 307 677 320 669 332 654 342 655 349 663 356 667 371 668 420 655 433 648 440 636 463 637 493 632 496 629 493 578 481 472 476 449 471 400 456 321 447 252 439 218 432 206 421 195 375 162 366 153z'},
  denim: {luma: 32, d: 'M826 660 823 648 814 633 788 632 785 629 785 612 788 609 813 608 815 603 813 601 785 602 782 599 772 576 758 566 754 566 749 570 724 572 613 570 593 574 581 585 584 614 578 619 578 629 574 634 574 640 580 644 580 653 583 658 583 671 589 676 607 676 619 679 691 678 722 680 732 678 813 678 825 671z'},
  strap: {luma: 36, d: 'M275 574 265 597 265 601 300 630 399 664 480 683 486 682 488 637 487 622 379 600 301 572 277 572zM451 79 424 101 414 121 414 125 504 139 562 161 610 195 612 195 616 191 644 151 648 147 652 147 661 152 676 184 684 293 686 376 690 379 696 379 704 382 724 396 724 444 712 457 699 468 663 466 660 469 645 500 613 558 613 561 639 589 644 591 698 600 746 598 769 609 774 609 799 596 846 539 894 462 927 374 929 365 934 312 911 276 877 246 875 242 868 200 865 191 839 163 762 150 758 146 746 114 740 108 713 89 621 66 543 53 490 58z'},
  boucle: {luma: 179, d: 'M371 450 333 451 291 463 280 472 274 481 271 496 274 545 290 590 300 609 298 615 302 623 309 629 316 627 333 635 364 632 377 627 401 612 400 495 391 465zM251 368 238 397 238 447 240 450 244 451 249 447 295 443 343 431 385 431 407 442 425 463 423 468 425 476 431 482 435 495 434 522 437 668 451 671 478 673 539 668 570 662 579 662 587 664 594 658 633 652 650 643 657 642 670 636 680 625 688 612 695 606 697 602 698 557 696 554 696 548 682 520 667 507 636 494 589 488 538 489 535 486 534 473 536 468 532 464 529 439 524 430 523 420 519 415 512 397 504 383 469 349 457 344 450 343 438 337 430 337 422 332 359 328 305 334 273 347 264 357z'},
  throw: {luma: 105, d: 'M239 465 236 473 239 484 236 493 231 499 232 507 226 518 226 526 230 531 224 537 224 541 228 544 232 544 235 548 226 552 225 562 235 575 238 575 243 569 247 571 248 587 252 590 259 592 266 586 265 577 267 567 264 558 266 551 271 546 270 497 273 489 273 476 281 471 288 463 299 463 307 469 314 468 317 471 319 480 324 485 327 492 327 504 330 507 344 500 351 504 343 511 343 513 348 515 352 519 352 522 362 532 380 583 380 594 374 631 376 634 383 634 385 636 383 642 386 645 394 646 396 640 400 636 406 635 411 630 419 630 433 616 439 614 448 606 455 606 458 603 457 598 437 578 437 575 439 573 463 573 465 571 466 564 463 556 461 533 451 510 435 497 413 488 396 489 374 480 364 482 354 476 344 476 335 473 320 459 314 456 309 449 301 449 298 445 291 447 278 446 267 448z'},
  glaze: {luma: 120, d: 'M613 397 611 399 611 418 603 426 575 446 559 473 554 498 560 557 572 590 594 619 624 628 665 631 717 629 750 621 767 598 783 557 786 503 772 455 751 431 730 421 726 417 725 399 723 397z'},
  grille: {luma: 168, d: 'M298 218 297 483 303 490 315 492 750 512 758 506 761 230 755 222 729 220 305 212zM697 429 713 429 724 434 734 444 739 455 739 471 734 482 724 492 713 497 697 497 686 492 676 482 671 471 671 455 676 444 686 434z'},
  mugs: {luma: 143, d: 'M474 377 474 414 478 429 486 444 498 453 504 455 544 457 556 455 563 451 576 434 578 428 581 399 581 385 579 379 581 377 595 385 602 397 601 407 598 412 583 421 582 427 584 429 590 429 599 425 608 416 612 405 612 395 609 386 599 375 590 371 584 371 580 376 574 371 542 374 480 371zM757 386 747 375 738 371 732 371 729 374 722 370 700 371 692 374 629 373 624 378 626 424 629 436 641 452 648 456 666 459 701 456 732 430 747 425 756 416 760 405 760 395zM460 388 449 375 440 371 431 371 426 367 396 371 346 370 332 368 327 370 323 375 323 410 326 422 334 437 349 450 407 450 412 448 428 429 443 428 449 425 458 416 462 405zM435 381 445 385 452 397 450 409 445 415 438 419 433 419 431 417 433 383z'},
  nest: {luma: 110, d: 'M345 364 346 376 357 401 373 416 376 424 380 428 394 429 411 434 458 433 473 424 476 417 480 413 487 411 490 405 500 396 499 389 506 378 514 380 558 380 576 366 582 368 590 385 605 397 631 400 638 395 666 397 685 371 688 362 688 353 682 345 665 340 650 338 609 338 600 340 597 337 599 319 596 314 588 308 562 304 498 304 495 306 483 307 473 315 472 330 474 339 471 342 456 340 401 340 377 343 350 351 347 355 348 359z'},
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

const CATALOG: [number, number] = [1024, 768];
const WIDE: [number, number] = [1280, 720];

const SHOTS = {
  pack: {file: 'catalog/ecom-backpack', size: CATALOG, x: 0.49, y: 0.49, zoom: 1.12, part: 'pack'},
  jacket: {file: 'catalog/ecom-jacket', size: CATALOG, x: 0.31, y: 0.5, zoom: 1.1, part: 'jacket'},
  jean: {file: 'catalog/ecom-jacket', size: CATALOG, x: 0.69, y: 0.8, zoom: 2.2, part: 'denim'},
  watch: {file: 'catalog/ecom-fieldwatch', size: CATALOG, x: 0.54, y: 0.46, zoom: 1.06, part: 'strap'},
  chair: {file: 'catalog/ecom-chair-nordic', size: CATALOG, x: 0.45, y: 0.72, zoom: 1.24, part: 'boucle'},
  throw: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.27, y: 0.75, zoom: 2.2, part: 'throw'},
  lamp: {file: 'catalog/ecom-lamp-ceramic', size: CATALOG, x: 0.652, y: 0.47, zoom: 1.12, part: 'glaze'},
  speaker: {file: 'catalog/life-hardware-speaker', size: WIDE, x: 0.48, y: 0.52, zoom: 1.02, part: 'grille'},
  kettle: {file: 'catalog/ecom-pourover', size: CATALOG, x: 0.2, y: 0.3, zoom: 1.5},
  cone: {file: 'catalog/ecom-pourover', size: CATALOG, x: 0.57, y: 0.66, zoom: 1.5},
  mugs: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.425, y: 0.57, zoom: 1.5, part: 'mugs'},
  bowls: {file: 'catalog/ecom-table-oak', size: CATALOG, x: 0.505, y: 0.49, zoom: 1.95, part: 'nest'},
} satisfies Record<string, Shot>;

type ShotId = keyof typeof SHOTS;

/** A cabin at dusk, the same in both themes. */
const HERO: Shot = {file: 'catalog/life-cabin-retreat', size: WIDE, x: 0.62, y: 0.5, zoom: 1};

// ============= FIXTURES =============

type CategoryId = 'packs' | 'cabin' | 'clothing' | 'watches' | 'camp';
type Trip = 'Day hikes' | 'Weekends' | 'Long trails' | 'Winter trips';

interface Product {
  id: string;
  name: string;
  category: CategoryId;
  type: string;
  cents: number;
  was?: number;
  shot: ShotId;
  /** Recolors the traced part. Left out, the product is as photographed. */
  dye?: string;
  trips: Trip[];
  note: string;
}

const PRODUCTS: Product[] = [
  {id: 'ridge45', name: 'Ridgeline 45', category: 'packs', type: 'Overnight packs', cents: 21900, shot: 'pack', trips: ['Weekends', 'Long trails'], note: 'Waxed canvas, 45 L'},
  {id: 'scree18', name: 'Scree 18', category: 'packs', type: 'Day packs', cents: 8900, shot: 'pack', dye: '#A9512E', trips: ['Day hikes'], note: 'Waxed canvas, 18 L'},
  {id: 'tarn28', name: 'Tarn 28', category: 'packs', type: 'Day packs', cents: 12400, shot: 'pack', dye: '#40597F', trips: ['Day hikes', 'Weekends'], note: 'Waxed canvas, 28 L'},
  {id: 'moraine65', name: 'Moraine 65', category: 'packs', type: 'Overnight packs', cents: 28900, shot: 'pack', dye: '#4E5257', trips: ['Long trails', 'Winter trips'], note: 'Waxed canvas, 65 L'},
  {id: 'halo', name: 'Halo lounge chair', category: 'cabin', type: 'Seating', cents: 62300, was: 89000, shot: 'chair', trips: ['Weekends', 'Winter trips'], note: 'Boucle and white oak'},
  {id: 'drift', name: 'Drift throw', category: 'cabin', type: 'Throws', cents: 11550, was: 16500, shot: 'throw', trips: ['Weekends', 'Winter trips'], note: 'Lambswool, 130 by 180 cm'},
  {id: 'pleat', name: 'Pleat lamp', category: 'cabin', type: 'Light and sound', cents: 16800, was: 24000, shot: 'lamp', trips: ['Weekends'], note: 'Stoneware, linen shade'},
  {id: 'hearthbox', name: 'Hearth speaker', category: 'cabin', type: 'Light and sound', cents: 24430, was: 34900, shot: 'speaker', trips: ['Weekends', 'Winter trips'], note: 'Plays 20 hours unplugged'},
  {id: 'squall', name: 'Squall jacket', category: 'clothing', type: 'Jackets', cents: 18900, shot: 'jacket', trips: ['Day hikes', 'Weekends', 'Long trails'], note: 'Waxed twill, four pockets'},
  {id: 'hearth', name: 'Hearth jacket', category: 'clothing', type: 'Jackets', cents: 24900, shot: 'jacket', dye: '#456049', trips: ['Winter trips'], note: 'Twill, lined in wool'},
  {id: 'loft', name: 'Loft jacket', category: 'clothing', type: 'Jackets', cents: 14500, shot: 'jacket', dye: '#445C82', trips: ['Day hikes', 'Weekends'], note: 'Light twill, unlined'},
  {id: 'talus', name: 'Talus jean', category: 'clothing', type: 'Denim', cents: 17900, shot: 'jean', trips: ['Day hikes', 'Weekends', 'Long trails'], note: 'Selvedge, 14 oz'},
  {id: 'cirque', name: 'Cirque field watch', category: 'watches', type: 'Titanium', cents: 39500, shot: 'watch', trips: ['Day hikes', 'Weekends', 'Long trails'], note: 'Automatic, saddle strap'},
  {id: 'rime', name: 'Rime field watch', category: 'watches', type: 'Cold weather', cents: 42900, shot: 'watch', dye: '#3B3E44', trips: ['Winter trips'], note: 'Runs to −20°F, black strap'},
  {id: 'wisp', name: 'Wisp kettle', category: 'camp', type: 'Coffee', cents: 5900, shot: 'kettle', trips: ['Weekends', 'Long trails'], note: 'Matte steel, 900 ml'},
  {id: 'spring', name: 'Spring pour over', category: 'camp', type: 'Coffee', cents: 4200, shot: 'cone', trips: ['Weekends'], note: 'Stoneware cone, glass jug'},
  {id: 'enamel', name: 'Speckled mugs, three', category: 'camp', type: 'Table', cents: 4800, shot: 'mugs', trips: ['Day hikes', 'Weekends'], note: '300 ml each'},
  {id: 'basin', name: 'Basin bowls, three', category: 'camp', type: 'Table', cents: 6400, shot: 'bowls', trips: ['Weekends', 'Winter trips'], note: 'Stoneware, they nest'},
];
const productOf = (id: string) => PRODUCTS.find(product => product.id === id) ?? PRODUCTS[0];

interface Category {
  id: CategoryId;
  name: string;
  hero: string;
  best: [string, string];
  tint: string;
  pitch: string;
  pitchAction: string;
  pitchType: string;
}

const CATEGORIES: Category[] = [
  {id: 'packs', name: 'Packs', hero: 'ridge45', best: ['ridge45', 'scree18'], tint: 'light-dark(#DCE8DF, #24352C)', pitch: 'Fitted to your back in ten minutes, free in every shop', pitchAction: 'See overnight packs', pitchType: 'Overnight packs'},
  {id: 'cabin', name: 'Cabin', hero: 'halo', best: ['halo', 'drift'], tint: 'light-dark(#F6E4CF, #3A2B1B)', pitch: 'Everything for the cabin is 30% off through Sunday', pitchAction: 'See throws', pitchType: 'Throws'},
  {id: 'clothing', name: 'Clothing', hero: 'squall', best: ['squall', 'loft'], tint: 'light-dark(#F3EBCB, #353018)', pitch: 'Jackets we will rewax for as long as you own them', pitchAction: 'See jackets', pitchType: 'Jackets'},
  {id: 'watches', name: 'Watches', hero: 'cirque', best: ['cirque', 'rime'], tint: 'light-dark(#EADFD3, #332A21)', pitch: 'Trade in an old watch and get $25 off a new one', pitchAction: 'See titanium', pitchType: 'Titanium'},
  {id: 'camp', name: 'Camp kitchen', hero: 'wisp', best: ['wisp', 'enamel'], tint: 'light-dark(#DDE6EE, #232F39)', pitch: 'Good coffee for two from one small kettle', pitchAction: 'See coffee gear', pitchType: 'Coffee'},
];
const categoryOf = (id: CategoryId) => CATEGORIES.find(category => category.id === id) ?? CATEGORIES[0];
const typesOf = (id: CategoryId) => [...new Set(PRODUCTS.filter(product => product.category === id).map(product => product.type))];
const tripsOf = (id: CategoryId) => (['Day hikes', 'Weekends', 'Long trails', 'Winter trips'] as Trip[]).filter(trip => PRODUCTS.some(product => product.category === id && product.trips.includes(trip)));

interface Offer {
  code: string;
  category: CategoryId;
  percent: number;
}
const OFFERS: Record<string, Offer> = {
  RIDGE20: {code: 'RIDGE20', category: 'packs', percent: 20},
  LAYER15: {code: 'LAYER15', category: 'clothing', percent: 15},
};

const FREE_SHIPPING = 9900;
const SHIPPING = 800;

const NOTICES: {text: string; code?: string}[] = [
  {text: '30% off everything for the cabin'},
  {text: 'Take 20% off any pack with RIDGE20', code: 'RIDGE20'},
  {text: 'Free shipping when you spend $99'},
];

/** What the shelf is showing. */
interface View {
  category?: CategoryId;
  type?: string;
  trip?: Trip;
}

// ============= HELPERS =============

const money = (cents: number) => \`$\${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}\`;
const shelfTitle = ({category, type, trip}: View) => type ?? (category != null ? \`\${categoryOf(category).name}\${trip == null ? '' : \` for \${trip.toLowerCase()}\`}\` : 'Everything in the shop');

/** What the shelf shows before anyone picks a menu link. */
const FEATURED = ['ridge45', 'halo', 'squall', 'cirque', 'drift', 'wisp', 'pleat', 'enamel'].map(productOf);
const matchesView = (product: Product, {category, type, trip}: View) => (category == null || product.category === category) && (type == null || product.type === type) && (trip == null || product.trips.includes(trip));

function searchProducts(query: string): Product[] {
  const words = query.toLowerCase().split(/\\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return PRODUCTS.filter(product => {
    const text = \`\${product.name} \${product.type} \${categoryOf(product.category).name} \${product.trips.join(' ')} \${product.note}\`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#22563C, #93D3AE)',
  '--color-text-accent': 'light-dark(#22563C, #9BD8B4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0C2417)',
  '--color-accent-muted': 'light-dark(rgba(34, 86, 60, 0.08), rgba(147, 211, 174, 0.12))',
  '--color-background-body': 'light-dark(#FFFFFF, #141614)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B1E1B)',
  '--color-background-card': 'light-dark(#FFFFFF, #1B1E1B)',
  '--color-text-secondary': 'light-dark(#5B635D, #A7AFA8)',
  '--cs-tile': 'light-dark(#F1F3EF, #232723)',
  '--cs-sale': 'light-dark(#B03A1E, #FF9B80)',
  '--cs-bar': 'light-dark(#1B3B2B, #0D1C14)',
  '--cs-scrim': 'light-dark(rgba(20, 28, 23, 0.38), rgba(0, 0, 0, 0.6))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const COMPACT = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';
const FOCUS = '2px solid var(--color-accent)';

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {
    position: 'relative',
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},
  strong: {fontWeight: 600},
  num: {fontVariantNumeric: 'tabular-nums'},
  sale: {color: 'var(--cs-sale)'},
  struck: {textDecoration: 'line-through', color: 'var(--color-text-secondary)'},
  wrap: {width: '100%', maxWidth: 1296, marginInline: 'auto', paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'}},
  plain: {
    borderWidth: 0,
    padding: 0,
    margin: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
  },

  // ---- offer bar ----
  notices: {backgroundColor: 'var(--cs-bar)', color: 'var(--color-on-dark)'},
  noticeRow: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, fontSize: 13, lineHeight: '18px'},
  noticeText: {display: 'flex', justifyContent: 'center', gap: 8, width: {default: 420, [PHONE]: 'auto'}, flexGrow: {default: 0, [PHONE]: 1}, textAlign: 'center', whiteSpace: 'nowrap'},
  noticeUse: {fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3, outline: {default: 'none', ':focus-visible': '2px solid var(--color-on-dark)'}},
  noticeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    color: 'var(--color-on-dark)',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.14)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-on-dark)'},
    outlineOffset: -2,
  },

  // ---- store bar ----
  bar: {position: 'relative', backgroundColor: 'var(--color-background-surface)', borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  barRow: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', height: 64},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', marginInlineEnd: {default: 'var(--spacing-5)', [COMPACT]: 'auto'}, whiteSpace: 'nowrap'},
  cats: {display: {default: 'flex', [COMPACT]: 'none'}, alignSelf: 'stretch', marginInlineEnd: 'auto'},
  cat: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    height: '100%',
    paddingInline: 14,
    fontSize: 15,
    fontWeight: 500,
    outlineOffset: -4,
    '::after': {content: '""', position: 'absolute', insetInline: 14, insetBlockEnd: 0, height: 2, backgroundColor: 'var(--color-accent)', transform: 'scaleX(0)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [REDUCED]: '0ms'}},
  },
  catOn: {color: 'var(--color-text-accent)', '::after': {transform: 'scaleX(1)'}},
  searchBox: {width: {default: 240, [COMPACT]: '100%'}},
  searchRow: {paddingBlockEnd: 12},
  bagCount: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 20,
    height: 20,
    paddingInline: 5,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontSize: 12,
    lineHeight: '20px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- menu sheet ----
  sheet: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: '100%',
    maxHeight: 'calc(100dvh - 170px)',
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '160ms',
  },
  sheetGrid: {display: 'grid', gridTemplateColumns: '180px 160px minmax(0, 1fr) minmax(0, 1.1fr)', columnGap: 'var(--spacing-8)', paddingBlock: 'var(--spacing-8)'},
  sheetTitle: {margin: 0, marginBlockEnd: 10, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  sheetList: {listStyle: 'none', margin: 0, padding: 0},
  sheetLink: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    width: 'calc(100% + 20px)',
    marginInline: -10,
    paddingBlock: 7,
    paddingInline: 10,
    borderRadius: 'var(--radius-element)',
    fontSize: 16,
    fontWeight: 500,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    outlineOffset: -2,
  },
  minis: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 'var(--spacing-4)'},
  pitch: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--spacing-4)', minHeight: 208, padding: 'var(--spacing-5)', borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  pitchText: {position: 'relative', margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 650, letterSpacing: '-0.012em', maxWidth: '52%', textWrap: 'balance'},
  pitchArt: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, width: '42%'},
  results: {paddingBlock: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  resultHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBlockEnd: 'var(--spacing-4)'},
  hint: {
    height: 32,
    paddingInline: 14,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--cs-tile)', ':hover': 'var(--color-accent-muted)'},
    fontSize: 14,
  },
  resultGrid: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, columnGap: 'var(--spacing-5)', rowGap: 4},
  result: {display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, paddingBlock: 8},
  resultArt: {width: 64, height: 64, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--cs-tile)'},
  mark: {backgroundColor: 'transparent', color: 'var(--color-text-accent)', fontWeight: 700},
  scrim: {position: 'absolute', inset: 0, zIndex: 4, backgroundColor: 'var(--cs-scrim)', animationName: {default: stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}}), [REDUCED]: 'none'}, animationDuration: '160ms'},

  // ---- hero ----
  hero: {position: 'relative', height: {default: 456, [PHONE]: 440}, overflow: 'hidden', backgroundColor: '#0E1A22', color: '#FFFFFF'},
  heroShade: {position: 'absolute', inset: 0, backgroundImage: {default: 'linear-gradient(90deg, rgba(7, 14, 20, 0.86) 0%, rgba(7, 14, 20, 0.66) 34%, rgba(7, 14, 20, 0) 62%)', [PHONE]: 'linear-gradient(180deg, rgba(7, 14, 20, 0.84) 0%, rgba(7, 14, 20, 0.68) 40%, rgba(7, 14, 20, 0) 66%)'}},
  heroText: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingBlockStart: {default: 76, [PHONE]: 36}},
  heroTitle: {margin: 0, color: '#FFFFFF', fontSize: {default: 60, [PHONE]: 40}, lineHeight: {default: '62px', [PHONE]: '43px'}, fontWeight: 700, letterSpacing: '-0.035em', maxWidth: 560, textWrap: 'balance'},
  heroNote: {margin: 0, marginBlockStart: 14, marginBlockEnd: 24, fontSize: 18, lineHeight: '26px', color: '#FFFFFF', maxWidth: {default: 400, [PHONE]: 250}, textWrap: 'pretty'},
  heroButton: {
    height: 44,
    paddingInline: 22,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: '#FFFFFF', ':hover': '#F3E7D3'},
    color: '#1B2B22',
    fontSize: 16,
    fontWeight: 600,
    outline: {default: 'none', ':focus-visible': '3px solid #FFD58A'},
  },

  // ---- pictures ----
  art: {position: 'relative', display: 'block', overflow: 'hidden', backgroundColor: 'var(--cs-tile)'},
  fill: {position: 'absolute', inset: 0, borderRadius: 'inherit'},

  // ---- sections ----
  sections: {display: 'flex', flexDirection: 'column', gap: {default: 72, [PHONE]: 48}, paddingBlockStart: {default: 40, [PHONE]: 28}, paddingBlockEnd: {default: 56, [PHONE]: 40}},
  title: {margin: 0, fontSize: {default: 26, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, fontWeight: 700, letterSpacing: '-0.02em'},
  tiles: {display: 'grid', gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [PHONE]: 'repeat(6, minmax(0, 1fr))'}, gap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}},
  tile: {'--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.05'}, [REDUCED]: '1'}, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBlockEnd: 12, borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  tileHalf: {gridColumn: {default: 'auto', [PHONE]: 'span 2'}},
  tileThird: {gridColumn: {default: 'auto', [PHONE]: 'span 3'}},
  tileArt: {width: '100%', height: {default: 148, [PHONE]: 96}},
  tileName: {fontSize: {default: 16, [PHONE]: 15}, fontWeight: 600, marginBlockStart: 10},

  shelfHead: {display: 'flex', alignItems: 'baseline', gap: 'var(--spacing-3)', marginBlockEnd: 'var(--spacing-5)', scrollMarginBlockStart: 24},
  grid: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'repeat(2, minmax(0, 1fr))'}, columnGap: {default: 'var(--spacing-4)', [PHONE]: 'var(--spacing-3)'}, rowGap: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-6)'}},
  product: {'--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.04'}, [REDUCED]: '1'}, minWidth: 0},
  productArt: {position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: {default: 236, [PHONE]: 168}, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--cs-tile)'},
  miniArt: {height: 128},
  add: {position: 'absolute', insetInlineEnd: 10, insetBlockEnd: 10},
  productName: {marginBlockStart: 10, fontWeight: 600},
  prices: {display: 'flex', gap: 8, fontVariantNumeric: 'tabular-nums'},

  offers: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [COMPACT]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-4)'},
  offer: {position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minHeight: {default: 252, [PHONE]: 300}, padding: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'}, borderRadius: 'var(--radius-container)', overflow: 'hidden'},
  offerTitle: {position: 'relative', margin: 0, fontSize: {default: 30, [PHONE]: 26}, lineHeight: {default: '34px', [PHONE]: '30px'}, fontWeight: 700, letterSpacing: '-0.024em', maxWidth: {default: 260, [PHONE]: '54%'}, textWrap: 'balance'},
  offerNote: {margin: 0, marginBlockStart: 8, maxWidth: {default: 230, [PHONE]: '52%'}},
  offerEnd: {marginBlockStart: 'auto', paddingBlockStart: 'var(--spacing-4)'},
  offerArt: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, width: {default: '46%', [PHONE]: '42%'}},

  facts: {display: 'grid', gridTemplateColumns: {default: 'repeat(4, minmax(0, 1fr))', [COMPACT]: 'repeat(2, minmax(0, 1fr))'}, columnGap: 'var(--spacing-6)', rowGap: 'var(--spacing-6)', paddingBlockStart: 'var(--spacing-6)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},

  // ---- bag ----
  bag: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', paddingBlockStart: 'var(--spacing-4)'},
  shipTrack: {height: 6, marginBlockStart: 8, borderRadius: 3, backgroundColor: 'var(--cs-tile)', overflow: 'hidden'},
  shipFill: {height: '100%', borderRadius: 3, backgroundColor: 'var(--color-accent)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  line: {display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr) auto', columnGap: 14, alignItems: 'center'},
  lineArt: {width: 72, height: 72, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--cs-tile)'},
  qty: {display: 'inline-flex', alignItems: 'center', gap: 4, marginInlineStart: -6, fontVariantNumeric: 'tabular-nums'},
  qtyValue: {minWidth: 20, textAlign: 'center'},
  codeRow: {display: 'flex', alignItems: 'flex-end', gap: 'var(--spacing-2)'},
  codeField: {flexGrow: 1},
  totals: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, margin: 0, paddingBlockStart: 'var(--spacing-4)', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  total: {margin: 0, textAlign: 'end'},
  totalBig: {fontSize: 18, fontWeight: 650},

  // ---- phone menu ----
  menuList: {listStyle: 'none', margin: 0, padding: 0, paddingBlockStart: 'var(--spacing-2)'},
  menuRow: {display: 'flex', alignItems: 'center', gap: 14, width: '100%', minHeight: 64, fontSize: 18, fontWeight: 600, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  menuSub: {minHeight: 50, fontSize: 16, fontWeight: 500},
  menuTitle: {marginBlockStart: 'var(--spacing-5)', fontSize: 13, color: 'var(--color-text-secondary)'},
  menuArt: {width: 48, height: 48, borderRadius: 'var(--radius-element)', flexShrink: 0},
  grow: {marginInlineEnd: 'auto'},
});

// ============= PICTURES =============

function Art({product, xstyle}: {product: Product; xstyle?: stylex.StyleXStyles}) {
  return (
    <span {...stylex.props(s.art, xstyle)}>
      <Photo shot={SHOTS[product.shot]} dye={product.dye} />
    </span>
  );
}

/** Three stacked stones. */
function CairnMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" fill="var(--color-accent)">
      <path d="M11 4.6c2.8-1.5 7-1 8 1.2.8 2-1.6 3.4-4.6 3.4-3.2 0-5.8-3-3.4-4.600z" />
      <path d="M7.200 12.600c3.600-2.300 13-2.200 15.200.4 1.900 2.400-1.900 4.300-7.400 4.300-5.800 0-11-2.400-7.800-4.700z" />
      <path d="M3.600 21.700c4.200-3 18.600-3 22.400 0 3 2.500-2 5.100-11 5.100S.4 24 3.600 21.700z" />
    </svg>
  );
}

// ============= SMALL PARTS =============

function Highlight({text, query}: {text: string; query: string}) {
  const word = query.trim().split(/\\s+/)[0] ?? '';
  const at = word === '' ? -1 : text.toLowerCase().indexOf(word.toLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark {...stylex.props(s.mark)}>{text.slice(at, at + word.length)}</mark>
      {text.slice(at + word.length)}
    </>
  );
}

function Price({product}: {product: Product}) {
  return (
    <span {...stylex.props(s.prices)}>
      <span {...stylex.props(product.was != null && s.sale)}>{money(product.cents)}</span>
      {product.was != null && <s {...stylex.props(s.struck)}>{money(product.was)}</s>}
    </span>
  );
}

function ProductTile({product, isMini = false, onAdd}: {product: Product; isMini?: boolean; onAdd: (id: string) => void}) {
  return (
    <div {...stylex.props(s.product)}>
      <div {...stylex.props(s.productArt, isMini && s.miniArt)}>
        <Art product={product} xstyle={s.fill} />
        <span {...stylex.props(s.add)}>
          <IconButton size={isMini ? 'sm' : 'md'} variant="primary" label={\`Add \${product.name} to bag\`} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onAdd(product.id)} />
        </span>
      </div>
      <div {...stylex.props(s.productName)}>{product.name}</div>
      {!isMini && <div {...stylex.props(s.quiet, s.small)}>{product.note}</div>}
      <Price product={product} />
    </div>
  );
}

function NoticeBar({onCode}: {onCode: (code: string) => void}) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const isMoving = !isPaused && !isHeld && !isStill;
  useEffect(() => {
    if (!isMoving) return;
    const timer = setInterval(() => setIndex(current => (current + 1) % NOTICES.length), 7000);
    return () => clearInterval(timer);
  }, [isMoving]);
  const turn = (by: number) => setIndex(current => (current + by + NOTICES.length) % NOTICES.length);
  const notice = NOTICES[index];
  const code = notice.code;
  return (
    <section aria-label="Offers" onPointerEnter={() => setIsHeld(true)} onPointerLeave={() => setIsHeld(false)} onFocus={() => setIsHeld(true)} onBlur={() => setIsHeld(false)} {...stylex.props(s.notices)}>
      <div {...stylex.props(s.wrap, s.noticeRow)}>
        <button type="button" aria-label="Previous offer" onClick={() => turn(-1)} {...stylex.props(s.plain, s.noticeButton)}>
          <Icon icon={ChevronLeftIcon} size="xsm" color="inherit" />
        </button>
        <span aria-live={isMoving ? 'off' : 'polite'} {...stylex.props(s.noticeText)}>
          {notice.text}
          {code != null && (
            <button type="button" onClick={() => onCode(code)} {...stylex.props(s.plain, s.noticeUse)}>
              Use it
            </button>
          )}
        </span>
        <button type="button" aria-label="Next offer" onClick={() => turn(1)} {...stylex.props(s.plain, s.noticeButton)}>
          <Icon icon={ChevronRightIcon} size="xsm" color="inherit" />
        </button>
        {!isStill && (
          <button type="button" aria-label={isPaused ? 'Play offers' : 'Pause offers'} onClick={() => setIsPaused(!isPaused)} {...stylex.props(s.plain, s.noticeButton)}>
            <Icon icon={isPaused ? PlayIcon : PauseIcon} size="xsm" color="inherit" />
          </button>
        )}
      </div>
    </section>
  );
}

// ============= MENU SHEETS =============

interface MenuProps {
  category: Category;
  onView: (view: View) => void;
  onAdd: (id: string) => void;
}

function CategorySheet({category, onView, onAdd}: MenuProps) {
  const types = typesOf(category.id);
  const links = (title: string, items: {label: string; view: View}[]) => (
    <div>
      <h3 {...stylex.props(s.sheetTitle)}>{title}</h3>
      <ul {...stylex.props(s.sheetList)}>
        {items.map(({label, view}) => (
          <li key={label}>
            <button type="button" onClick={() => onView(view)} {...stylex.props(s.plain, s.sheetLink)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div {...stylex.props(s.wrap, s.sheetGrid)}>
      {links(category.name, [...types.map(type => ({label: type, view: {category: category.id, type}})), {label: \`All \${category.name.toLowerCase()}\`, view: {category: category.id}}])}
      {links('Made for', tripsOf(category.id).map(trip => ({label: trip, view: {category: category.id, trip}})))}
      <div>
        <h3 {...stylex.props(s.sheetTitle)}>Best sellers</h3>
        <div {...stylex.props(s.minis)}>
          {category.best.map(id => (
            <ProductTile key={id} product={productOf(id)} isMini onAdd={onAdd} />
          ))}
        </div>
      </div>
      <div {...stylex.props(s.pitch)} style={{backgroundColor: category.tint}}>
        <p {...stylex.props(s.pitchText)}>{category.pitch}</p>
        <Art product={productOf(category.hero)} xstyle={s.pitchArt} />
        <Button variant="primary" label={category.pitchAction} style={{position: 'relative'}} onClick={() => onView({category: category.id, type: category.pitchType})} />
      </div>
    </div>
  );
}

const HINTS = ['Throws', 'Winter', 'Jacket', 'Mugs'];

function SearchSheet({query, onQuery, onAdd}: {query: string; onQuery: (query: string) => void; onAdd: (id: string) => void}) {
  const found = searchProducts(query);
  const isEmpty = query.trim() === '';
  const shown = isEmpty ? CATEGORIES.map(category => productOf(category.best[0])).slice(0, 3) : found;
  return (
    <div {...stylex.props(s.wrap, s.results)}>
      <div aria-live="polite" {...stylex.props(s.resultHead)}>
        {isEmpty ? (
          <>
            <span {...stylex.props(s.quiet)}>Try</span>
            {HINTS.map(hint => (
              <button key={hint} type="button" onClick={() => onQuery(hint)} {...stylex.props(s.plain, s.hint)}>
                {hint}
              </button>
            ))}
          </>
        ) : (
          found.length > 0 && <span {...stylex.props(s.quiet)}>{found.length === 1 ? '1 match' : \`\${found.length} matches\`}</span>
        )}
      </div>
      {!isEmpty && found.length === 0 ? (
        <EmptyState isCompact title={\`Nothing matches “\${query.trim()}”\`} description="Try a kind of gear, like jacket, or a trip, like winter." actions={<Button label="Clear search" onClick={() => onQuery('')} />} />
      ) : (
        <div {...stylex.props(s.resultGrid)}>
          {shown.map(product => (
            <div key={product.id} {...stylex.props(s.result)}>
              <Art product={product} xstyle={s.resultArt} />
              <div>
                <div {...stylex.props(s.strong)}>
                  <Highlight text={product.name} query={query} />
                </div>
                <div {...stylex.props(s.quiet, s.small)}>
                  <Highlight text={product.type} query={query} />
                </div>
                <Price product={product} />
              </div>
              <Button size="sm" label={\`Add \${product.name} to bag\`} onClick={() => onAdd(product.id)}>
                Add
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= PHONE MENU =============

function PhoneMenu({onView, onClose}: {onView: (view: View) => void; onClose: () => void}) {
  const [openId, setOpenId] = useState<CategoryId | null>(null);
  const category = openId == null ? null : categoryOf(openId);
  if (category == null) {
    return (
      <>
        <DrawerHeader title="Shop" onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
        <ul {...stylex.props(s.menuList)}>
          {CATEGORIES.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => setOpenId(item.id)} {...stylex.props(s.plain, s.menuRow)}>
                <Art product={productOf(item.hero)} xstyle={s.menuArt} />
                <span {...stylex.props(s.grow)}>{item.name}</span>
                <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  }
  const row = (label: string, view: View) => (
    <li key={label}>
      <button type="button" onClick={() => onView(view)} {...stylex.props(s.plain, s.menuRow, s.menuSub)}>
        {label}
      </button>
    </li>
  );
  return (
    <>
      <DrawerHeader
        title={category.name}
        onOpenChange={onClose}
        startContent={<IconButton variant="ghost" label="Back to all categories" icon={<Icon icon={ArrowLeftIcon} size="sm" color="inherit" />} onClick={() => setOpenId(null)} />}
        style={{margin: '-20px -20px 0'}}
      />
      <ul {...stylex.props(s.menuList)}>
        {row(\`All \${category.name.toLowerCase()}\`, {category: category.id})}
        {typesOf(category.id).map(type => row(type, {category: category.id, type}))}
      </ul>
      <div {...stylex.props(s.menuTitle)}>Made for</div>
      <ul {...stylex.props(s.menuList)}>{tripsOf(category.id).map(trip => row(trip, {category: category.id, trip}))}</ul>
    </>
  );
}

// ============= BAG =============

type Lines = Record<string, number>;

interface BagProps {
  lines: Lines;
  offer: Offer | null;
  onQty: (id: string, qty: number) => void;
  onCode: (code: string) => boolean;
  onClearCode: () => void;
  onClose: () => void;
  onCheckout: () => void;
}

function BagView({lines, offer, onQty, onCode, onClearCode, onClose, onCheckout}: BagProps) {
  const [draft, setDraft] = useState('');
  const [isBad, setIsBad] = useState(false);
  const items = Object.entries(lines).map(([id, qty]) => ({product: productOf(id), qty}));
  const subtotal = items.reduce((sum, {product, qty}) => sum + product.cents * qty, 0);
  const covered = offer == null ? 0 : items.filter(({product}) => product.category === offer.category).reduce((sum, {product, qty}) => sum + product.cents * qty, 0);
  const discount = offer == null ? 0 : Math.round((covered * offer.percent) / 100);
  const due = subtotal - discount;
  const isFree = due >= FREE_SHIPPING;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const apply = () => {
    const isFine = onCode(draft.trim().toUpperCase());
    setIsBad(!isFine);
    if (isFine) setDraft('');
  };
  return (
    <>
      <DrawerHeader title={count === 0 ? 'Your bag' : \`Your bag, \${count}\`} onOpenChange={onClose} style={{margin: '-20px -20px 0'}} />
      {items.length === 0 ? (
        <EmptyState title="Your bag is empty" description="Add something from the shop and it will wait here." actions={<Button label="Keep looking" onClick={onClose} />} />
      ) : (
        <div {...stylex.props(s.bag)}>
          <div>
            <span {...stylex.props(s.num)}>{isFree ? 'You get free shipping' : \`\${money(FREE_SHIPPING - due)} more for free shipping\`}</span>
            <div role="progressbar" aria-label="Free shipping" aria-valuenow={Math.min(100, Math.round((due / FREE_SHIPPING) * 100))} {...stylex.props(s.shipTrack)}>
              <div {...stylex.props(s.shipFill)} style={{width: \`\${Math.min(100, (due / FREE_SHIPPING) * 100)}%\`}} />
            </div>
          </div>
          {items.map(({product, qty}) => (
            <div key={product.id} {...stylex.props(s.line)}>
              <Art product={product} xstyle={s.lineArt} />
              <div>
                <div {...stylex.props(s.strong)}>{product.name}</div>
                <div {...stylex.props(s.qty)}>
                  <IconButton size="sm" variant="ghost" label={qty === 1 ? \`Remove \${product.name}\` : \`One less \${product.name}\`} icon={<Icon icon={qty === 1 ? XIcon : MinusIcon} size="sm" color="inherit" />} onClick={() => onQty(product.id, qty - 1)} />
                  <span {...stylex.props(s.qtyValue)}>{qty}</span>
                  <IconButton size="sm" variant="ghost" label={\`One more \${product.name}\`} icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} onClick={() => onQty(product.id, qty + 1)} />
                </div>
              </div>
              <span {...stylex.props(s.num)}>{money(product.cents * qty)}</span>
            </div>
          ))}
          <div {...stylex.props(s.codeRow)}>
            <div {...stylex.props(s.codeField)}>
              <TextInput label="Offer code" value={draft} placeholder="RIDGE20" onChange={value => { setDraft(value); setIsBad(false); }} onEnter={apply} status={isBad ? {type: 'error', message: 'That code is not one of ours'} : undefined} statusVariant="detached" />
            </div>
            <Button label="Apply" isDisabled={draft.trim() === ''} onClick={apply} />
          </div>
          <dl {...stylex.props(s.totals)}>
            <dt {...stylex.props(s.quiet)}>Subtotal</dt>
            <dd {...stylex.props(s.total)}>{money(subtotal)}</dd>
            {offer != null && (
              <>
                <dt {...stylex.props(s.quiet)}>
                  {offer.code}, {offer.percent}% off {categoryOf(offer.category).name.toLowerCase()}{' '}
                  <button type="button" onClick={onClearCode} aria-label={\`Remove \${offer.code}\`} {...stylex.props(s.plain, s.strong)}>
                    Remove
                  </button>
                </dt>
                <dd {...stylex.props(s.total)}>{discount === 0 ? 'Nothing to discount' : \`−\${money(discount)}\`}</dd>
              </>
            )}
            <dt {...stylex.props(s.quiet)}>Shipping</dt>
            <dd {...stylex.props(s.total)}>{isFree ? 'Free' : money(SHIPPING)}</dd>
            <dt {...stylex.props(s.totalBig)}>Total</dt>
            <dd {...stylex.props(s.total, s.totalBig)}>{money(due + (isFree ? 0 : SHIPPING))}</dd>
          </dl>
          <Button variant="primary" size="lg" width="100%" label="Check out" onClick={onCheckout} />
        </div>
      )}
    </>
  );
}

// ============= PAGE =============

type Sheet = CategoryId | 'search' | null;

const FACTS = [
  {title: 'Free shipping over $99', text: 'In stock orders leave the same day.'},
  {title: 'Returns for a year', text: 'Muddy is fine. Send it back anyway.'},
  {title: 'Repairs for life', text: 'Zips, buckles, and seams, at cost.'},
  {title: 'Four shops', text: 'Bend, Boulder, Asheville, and Bellingham.'},
];

export default function StorefrontPromoNavigation() {
  const showToast = useToast();
  const isWide = useMediaQuery('(min-width: 1000px)');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View | null>(null);
  const [lines, setLines] = useState<Lines>({wisp: 1});
  const [offer, setOffer] = useState<Offer | null>(null);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Waits a moment so passing over the bar does not flash menus.
  const later = (next: Sheet, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSheet(next), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const count = Object.values(lines).reduce((sum, qty) => sum + qty, 0);
  const isFiltered = view != null;
  const shelf = view == null ? FEATURED : PRODUCTS.filter(product => matchesView(product, view));

  const showView = (next: View) => {
    clearTimeout(timer.current);
    setSheet(null);
    setIsMenuOpen(false);
    setQuery('');
    setView(next);
    requestAnimationFrame(() => shelfRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  };
  const setQty = (id: string, qty: number) =>
    setLines(current => {
      const next = {...current, [id]: qty};
      if (qty <= 0) delete next[id];
      return next;
    });
  const add = (id: string) => {
    setLines(current => ({...current, [id]: (current[id] ?? 0) + 1}));
    const dismiss = showToast({
      body: \`\${productOf(id).name} is in your bag\`,
      uniqueID: 'bag',
      endContent: <Button size="sm" variant="ghost" label="View bag" onClick={() => { dismiss(); setSheet(null); setIsBagOpen(true); }} />,
    });
  };
  const applyCode = (code: string): boolean => {
    const next = OFFERS[code];
    if (next == null) return false;
    setOffer(next);
    showToast({body: \`\${next.percent}% off \${categoryOf(next.category).name.toLowerCase()} is on your bag\`, uniqueID: 'code'});
    return true;
  };

  const search = (
    <TextInput
      label="Search the shop"
      isLabelHidden
      startIcon={SearchIcon}
      placeholder="Search the shop"
      autoComplete="off"
      hasClear
      value={query}
      onChange={value => {
        setQuery(value);
        setSheet('search');
      }}
      onFocus={() => {
        clearTimeout(timer.current);
        setSheet('search');
      }}
      width="100%"
    />
  );

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} style={{position: 'relative', zIndex: 5, overflow: 'visible'}}>
            <NoticeBar onCode={applyCode} />
            <div
              ref={barRef}
              onPointerLeave={event => {
                if (event.pointerType === 'mouse' && sheet !== 'search') later(null, 220);
              }}
              onKeyDown={event => {
                if (event.key !== 'Escape' || sheet == null) return;
                barRef.current?.querySelector<HTMLButtonElement>(\`[data-menu="\${sheet}"]\`)?.focus();
                setSheet(null);
              }}
              onBlur={event => {
                const next = event.relatedTarget;
                if (next instanceof Node && !event.currentTarget.contains(next)) setSheet(null);
              }}
              {...stylex.props(s.bar)}>
              <div {...stylex.props(s.wrap, s.barRow)}>
                {!isWide && <IconButton variant="ghost" label="Open menu" style={{marginInlineStart: -8}} icon={<Icon icon={MenuIcon} size="md" color="inherit" />} onClick={() => setIsMenuOpen(true)} />}
                <span {...stylex.props(s.brand)}>
                  <CairnMark />
                  Cairn Supply
                </span>
                <nav aria-label="Categories" {...stylex.props(s.cats)}>
                  {CATEGORIES.map(category => {
                    const isOn = sheet === category.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        data-menu={category.id}
                        aria-expanded={isOn}
                        onPointerEnter={event => {
                          if (event.pointerType === 'mouse') later(category.id, sheet == null ? 110 : 40);
                        }}
                        onClick={() => {
                          clearTimeout(timer.current);
                          setSheet(isOn ? null : category.id);
                        }}
                        onKeyDown={event => {
                          if (event.key !== 'ArrowDown') return;
                          event.preventDefault();
                          setSheet(category.id);
                          requestAnimationFrame(() => sheetRef.current?.querySelector('button')?.focus());
                        }}
                        {...stylex.props(s.plain, s.cat, isOn && s.catOn)}>
                        {category.name}
                      </button>
                    );
                  })}
                </nav>
                {isWide && <div {...stylex.props(s.searchBox)}>{search}</div>}
                <Button variant="ghost" label={\`Bag, \${count}\`} style={{marginInlineEnd: -12}} icon={<Icon icon={ShoppingBagIcon} size="md" color="inherit" />} onClick={() => { setSheet(null); setIsBagOpen(true); }}>
                  <span {...stylex.props(s.bagCount)}>{count}</span>
                </Button>
              </div>
              {!isWide && <div {...stylex.props(s.wrap, s.searchRow)}>{search}</div>}
              {sheet != null && (
                <div ref={sheetRef} role="region" aria-label={sheet === 'search' ? 'Search results' : \`\${categoryOf(sheet).name} menu\`} key={sheet === 'search' ? 'search' : 'menu'} onPointerEnter={() => clearTimeout(timer.current)} {...stylex.props(s.sheet)}>
                  {sheet === 'search' ? <SearchSheet query={query} onQuery={setQuery} onAdd={add} /> : <CategorySheet category={categoryOf(sheet)} onView={showView} onAdd={add} />}
                </div>
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <section aria-label="Cabin sale" {...stylex.props(s.hero)}>
              <Photo shot={HERO} alt="A lit A-frame cabin beside a stream, deep in a forest at dusk" />
              <span aria-hidden="true" {...stylex.props(s.heroShade)} />
              <div {...stylex.props(s.wrap, s.heroText)}>
                <h1 {...stylex.props(s.heroTitle)}>30% off a night at the cabin</h1>
                <p {...stylex.props(s.heroNote)}>Every chair, lamp and throw, through Sunday, October 4.</p>
                <button type="button" onClick={() => showView({category: 'cabin'})} {...stylex.props(s.plain, s.heroButton)}>
                  Shop the sale
                </button>
              </div>
            </section>

            <div {...stylex.props(s.wrap, s.sections)}>
              <section aria-label="Categories" {...stylex.props(s.tiles)}>
                {CATEGORIES.map((category, index) => (
                  <button key={category.id} type="button" onClick={() => showView({category: category.id})} style={{backgroundColor: category.tint}} {...stylex.props(s.plain, s.tile, index < 3 ? s.tileHalf : s.tileThird)}>
                    <Art product={productOf(category.hero)} xstyle={s.tileArt} />
                    <span {...stylex.props(s.tileName)}>{category.name}</span>
                  </button>
                ))}
              </section>

              <section aria-labelledby="shelf-title">
                <div ref={shelfRef} {...stylex.props(s.shelfHead)}>
                  <h2 id="shelf-title" {...stylex.props(s.title)}>
                    {view == null ? 'Packed most this fall' : shelfTitle(view)}
                  </h2>
                  <span aria-live="polite" {...stylex.props(s.quiet, s.num, s.grow)}>
                    {isFiltered && (shelf.length === 1 ? '1 item' : \`\${shelf.length} items\`)}
                  </span>
                  <Button label={isFiltered ? 'Clear' : \`See all \${PRODUCTS.length}\`} onClick={() => setView(isFiltered ? null : {})} />
                </div>
                <div {...stylex.props(s.grid)}>
                  {shelf.map(product => (
                    <ProductTile key={product.id} product={product} onAdd={add} />
                  ))}
                </div>
              </section>

              <section aria-label="Offer codes" {...stylex.props(s.offers)}>
                {[
                  {code: 'RIDGE20', title: '20% off any pack', text: 'Day packs to big haulers.', art: 'moraine65', category: 'packs' as const},
                  {code: 'LAYER15', title: '15% off jackets and denim', text: 'Twill, wool, and selvedge.', art: 'hearth', category: 'clothing' as const},
                ].map(item => {
                  const isOn = offer?.code === item.code;
                  return (
                    <div key={item.code} {...stylex.props(s.offer)} style={{backgroundColor: categoryOf(item.category).tint}}>
                      <h2 {...stylex.props(s.offerTitle)}>{item.title}</h2>
                      <p {...stylex.props(s.offerNote)}>
                        {item.text} Code {item.code}.
                      </p>
                      <Art product={productOf(item.art)} xstyle={s.offerArt} />
                      <div {...stylex.props(s.offerEnd)}>
                        <Button size="lg" variant="primary" label={isOn ? \`See \${categoryOf(item.category).name.toLowerCase()}\` : \`Use \${item.code}\`} style={{position: 'relative'}} onClick={() => (isOn ? showView({category: item.category}) : applyCode(item.code))} />
                      </div>
                    </div>
                  );
                })}
              </section>

              <section aria-label="How we work" {...stylex.props(s.facts)}>
                {FACTS.map(fact => (
                  <div key={fact.title}>
                    <div {...stylex.props(s.strong)}>{fact.title}</div>
                    <div {...stylex.props(s.quiet)}>{fact.text}</div>
                  </div>
                ))}
              </section>
            </div>
          </LayoutContent>
        }
      />
      {sheet != null && <div aria-hidden="true" onPointerDown={() => setSheet(null)} {...stylex.props(s.scrim)} />}

      <Drawer isOpen={isMenuOpen} onOpenChange={setIsMenuOpen} side="start" width={360} experimental={{isFullWidthOnMobile: true}} padding={5} label="Shop menu">
        {isMenuOpen && <PhoneMenu onView={showView} onClose={() => setIsMenuOpen(false)} />}
      </Drawer>
      <Drawer isOpen={isBagOpen} onOpenChange={setIsBagOpen} width={420} experimental={{isFullWidthOnMobile: true}} padding={5} label="Your bag">
        <BagView
          lines={lines}
          offer={offer}
          onQty={setQty}
          onCode={applyCode}
          onClearCode={() => setOffer(null)}
          onClose={() => setIsBagOpen(false)}
          onCheckout={() => {
            const before = {lines, offer};
            setLines({});
            setOffer(null);
            setIsBagOpen(false);
            const dismiss = showToast({
              body: 'Order placed. We will email you when it ships.',
              uniqueID: 'order',
              endContent: <Button size="sm" variant="ghost" label="Undo" onClick={() => { setLines(before.lines); setOffer(before.offer); dismiss(); }} />,
            });
          }}
        />
      </Drawer>
    </div>
  );
}
`;export{e as default};