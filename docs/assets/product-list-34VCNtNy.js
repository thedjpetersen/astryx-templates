var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Ridgeline Supply, a catalog of things made to be kept.
 *
 * Frame: Layout height="fill". A 60px header holds the mark, product search
 * and the cart. Below it: 264px filter rail | product area that scrolls on
 * its own, with a compare tray docked at its foot once something is picked.
 *
 * Every product is a crop of a studio photograph with its cloth, glaze or
 * leather traced, so a swatch dyes the item and leaves the light on it alone.
 * The price filter shows where the prices are. Its histogram counts what the
 * other filters leave.
 *
 * Interaction contract:
 *   filters    combine across groups; each count ignores its own group
 *   swatch     dyes the tile, the detail drawer and the cart line
 *   compare    up to three products; the dialog marks the best of each row
 *   cart       adds, changes quantity, and keeps a subtotal
 *
 * Responsive contract:
 *   >=960px   rail | grid (tiles keep 232px or more) or list
 *   <960px    rail opens in a Drawer; the header wraps search onto row two
 *   <640px    two tiles across; compare moves into the detail drawer, and
 *             list rows drop the weight, rating and cart columns
 *
 * Fixture policy: seventeen fixed products. Photographs ship with the site
 * under public/images.
 */

import {useMemo, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Token} from '@astryxdesign/core/Token';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  CheckIcon,
  HeartIcon,
  LayoutGridIcon,
  MinusIcon,
  PackageSearchIcon,
  PlusIcon,
  SearchIcon,
  ShoppingBagIcon,
  SlidersHorizontalIcon,
  StarIcon,
  TextAlignJustifyIcon,
  XIcon,
} from 'lucide-react';

// ============= PHOTOGRAPHS =============

/** Outlines of the parts a finish may recolor, traced on the source photograph, with their mean lightness (0 to 255). */
const OUTLINES = {
  pack: {luma: 78, d: 'M336 145 321 173 290 298 268 428 275 430 277 437 271 441 267 460 272 464 290 470 316 499 325 499 335 507 334 519 338 528 337 537 339 539 349 539 354 561 352 571 349 568 347 554 343 555 345 589 386 620 426 624 442 608 450 605 461 605 467 595 523 594 534 591 548 592 585 588 623 581 657 570 669 569 684 562 690 556 702 553 701 549 693 548 690 545 688 509 684 508 681 512 679 510 681 503 696 500 695 495 688 488 692 481 688 463 694 458 704 461 709 469 709 484 701 498 706 504 705 518 709 536 708 553 717 559 722 553 723 497 715 493 716 483 724 478 724 469 719 463 724 459 725 401 702 373 697 353 694 352 695 374 701 387 701 394 710 420 712 437 707 441 702 441 692 427 689 427 691 448 679 456 676 453 677 442 672 435 671 398 666 381 668 379 672 384 680 424 684 421 684 406 676 374 673 372 666 378 662 369 661 343 663 341 669 344 668 354 669 358 672 359 673 348 671 344 674 341 692 341 694 339 692 333 674 334 671 331 669 325 671 311 665 301 668 295 673 295 675 300 678 301 686 293 680 259 689 225 609 138 499 138 492 143 488 143 481 138 432 138 430 141 435 145 434 147 414 139zM536 525 545 533 565 529 570 531 570 570 568 576 561 583 557 583 541 570 542 562 536 560 533 556 535 551 534 527zM566 481 569 484 569 490 573 498 570 517 567 520 551 522 542 520 539 516 538 506 541 497 538 485 547 482 556 485 561 480zM484 467 491 469 497 483 506 488 507 511 505 516 496 523 490 520 483 501 481 470zM329 455 343 455 346 458 343 495 339 499 321 491 324 478 324 462zM524 354 533 358 547 357 554 354 559 357 561 383 575 445 575 453 571 461 565 464 559 472 551 471 535 476 530 471 530 452 533 451 546 457 548 450 541 432 535 401 532 397 528 399 525 396 523 380 530 377 530 372 527 371 524 376 522 374 521 358zM546 305 551 309 552 314 546 315 544 318 546 320 554 319 556 322 557 345 554 348 533 350 523 340 527 330 521 319 522 313 527 307zM501 281 503 283 502 313 498 325 499 342 494 391 494 446 500 454 501 460 498 464 486 461 483 457 488 452 487 390 492 382 492 377 489 374 489 350 493 334 496 284zM473 180 484 195 490 188 496 187 509 197 511 207 517 213 526 215 534 221 531 232 527 232 522 228 516 228 514 232 525 236 523 245 532 255 544 293 541 298 528 299 521 303 515 300 508 270 499 253 498 237 491 232 484 233 478 228 478 224 485 218 486 209 471 183zM593 170 607 183 619 181 634 198 641 212 653 218 658 226 654 239 674 284 672 288 666 288 659 293 654 291 651 280 635 248 631 233 623 230 614 221 619 209 592 175z'},
  jacket: {luma: 79, d: 'M343 122 340 124 340 129 333 142 326 142 316 134 312 134 301 140 292 140 287 132 287 120 289 114 282 114 278 116 252 147 194 181 173 199 163 214 155 214 152 211 152 205 150 204 148 206 148 229 140 235 140 257 138 259 140 264 140 277 137 281 135 301 118 364 110 420 114 538 121 580 135 632 137 646 136 657 138 661 136 678 144 685 150 700 156 685 171 681 187 680 213 683 259 683 300 679 307 677 320 669 332 654 342 655 349 663 356 667 371 668 420 655 433 648 440 636 463 637 493 632 496 629 493 578 481 472 476 449 471 400 456 321 447 252 439 218 432 206 421 195 375 162 366 153z'},
  denim: {luma: 32, d: 'M826 660 823 648 814 633 788 632 785 629 785 612 788 609 813 608 815 603 813 601 785 602 782 599 772 576 758 566 754 566 749 570 724 572 613 570 593 574 581 585 584 614 578 619 578 629 574 634 574 640 580 644 580 653 583 658 583 671 589 676 607 676 619 679 691 678 722 680 732 678 813 678 825 671z'},
  strap: {luma: 36, d: 'M275 574 265 597 265 601 300 630 399 664 480 683 486 682 488 637 487 622 379 600 301 572 277 572zM451 79 424 101 414 121 414 125 504 139 562 161 610 195 612 195 616 191 644 151 648 147 652 147 661 152 676 184 684 293 686 376 690 379 696 379 704 382 724 396 724 444 712 457 699 468 663 466 660 469 645 500 613 558 613 561 639 589 644 591 698 600 746 598 769 609 774 609 799 596 846 539 894 462 927 374 929 365 934 312 911 276 877 246 875 242 868 200 865 191 839 163 762 150 758 146 746 114 740 108 713 89 621 66 543 53 490 58z'},
  accents: {luma: 50, d: 'M959 347 945 403 945 408 1030 409 1032 411 1028 473 1030 475 1035 475 1038 478 1035 536 1033 538 1030 535 1022 479 1019 475 967 477 965 479 962 535 962 544 964 546 1031 544 1141 545 1176 544 1178 542 1168 479 1165 475 1114 475 1111 480 1106 536 1104 538 1102 536 1091 482 1091 476 1093 474 1098 474 1100 471 1081 349 1078 345zM134 218 131 224 126 283 128 285 194 283 195 276 182 218zM1096 214 1093 217 1083 273 1084 281 1092 281 1094 283 1086 343 1088 345 1149 345 1151 343 1148 290 1150 276 1144 216 1142 214zM186 145 151 145 140 146 138 148 131 209 133 213 182 212 199 210 199 204z'},
  grille: {luma: 168, d: 'M298 218 297 483 303 490 315 492 750 512 758 506 761 230 755 222 729 220 305 212zM697 429 713 429 724 434 734 444 739 455 739 471 734 482 724 492 713 497 697 497 686 492 676 482 671 471 671 455 676 444 686 434z'},
  glaze: {luma: 120, d: 'M613 397 611 399 611 418 603 426 575 446 559 473 554 498 560 557 572 590 594 619 624 628 665 631 717 629 750 621 767 598 783 557 786 503 772 455 751 431 730 421 726 417 725 399 723 397z'},
  boucle: {luma: 179, d: 'M371 450 333 451 291 463 280 472 274 481 271 496 274 545 290 590 300 609 298 615 302 623 309 629 316 627 333 635 364 632 377 627 401 612 400 495 391 465zM251 368 238 397 238 447 240 450 244 451 249 447 295 443 343 431 385 431 407 442 425 463 423 468 425 476 431 482 435 495 434 522 437 668 451 671 478 673 539 668 570 662 579 662 587 664 594 658 633 652 650 643 657 642 670 636 680 625 688 612 695 606 697 602 698 557 696 554 696 548 682 520 667 507 636 494 589 488 538 489 535 486 534 473 536 468 532 464 529 439 524 430 523 420 519 415 512 397 504 383 469 349 457 344 450 343 438 337 430 337 422 332 359 328 305 334 273 347 264 357z'},
  mugs: {luma: 143, d: 'M474 377 474 414 478 429 486 444 498 453 504 455 544 457 556 455 563 451 576 434 578 428 581 399 581 385 579 379 581 377 595 385 602 397 601 407 598 412 583 421 582 427 584 429 590 429 599 425 608 416 612 405 612 395 609 386 599 375 590 371 584 371 580 376 574 371 542 374 480 371zM757 386 747 375 738 371 732 371 729 374 722 370 700 371 692 374 629 373 624 378 626 424 629 436 641 452 648 456 666 459 701 456 732 430 747 425 756 416 760 405 760 395zM460 388 449 375 440 371 431 371 426 367 396 371 346 370 332 368 327 370 323 375 323 410 326 422 334 437 349 450 407 450 412 448 428 429 443 428 449 425 458 416 462 405zM435 381 445 385 452 397 450 409 445 415 438 419 433 419 431 417 433 383z'},
  nest: {luma: 110, d: 'M345 364 346 376 357 401 373 416 376 424 380 428 394 429 411 434 458 433 473 424 476 417 480 413 487 411 490 405 500 396 499 389 506 378 514 380 558 380 576 366 582 368 590 385 605 397 631 400 638 395 666 397 685 371 688 362 688 353 682 345 665 340 650 338 609 338 600 340 597 337 599 319 596 314 588 308 562 304 498 304 495 306 483 307 473 315 472 330 474 339 471 342 456 340 401 340 377 343 350 351 347 355 348 359z'},
  pot: {luma: 92, d: 'M385 533 381 541 381 550 386 558 386 567 382 581 378 587 376 602 374 605 373 653 382 693 393 721 400 732 401 744 398 749 405 752 408 756 409 767 616 767 616 762 630 735 634 723 634 716 639 707 639 697 646 691 653 669 653 657 655 654 655 610 653 600 647 589 641 571 641 558 647 549 646 538 630 528 591 520 565 519 561 523 560 533 546 550 538 550 535 547 535 537 529 531 529 525 535 519 535 516 530 514 521 517 521 532 525 537 525 542 517 553 512 553 509 550 509 547 502 541 505 525 502 512 487 516 488 519 494 523 493 538 489 545 481 545 478 542 479 533 471 518 447 518 415 522 409 527 395 528 392 531z'},
  throw: {luma: 105, d: 'M239 465 236 473 239 484 236 493 231 499 232 507 226 518 226 526 230 531 224 537 224 541 228 544 232 544 235 548 226 552 225 562 235 575 238 575 243 569 247 571 248 587 252 590 259 592 266 586 265 577 267 567 264 558 266 551 271 546 270 497 273 489 273 476 281 471 288 463 299 463 307 469 314 468 317 471 319 480 324 485 327 492 327 504 330 507 344 500 351 504 343 511 343 513 348 515 352 519 352 522 362 532 380 583 380 594 374 631 376 634 383 634 385 636 383 642 386 645 394 646 396 640 400 636 406 635 411 630 419 630 433 616 439 614 448 606 455 606 458 603 457 598 437 578 437 575 439 573 463 573 465 571 466 564 463 556 461 533 451 510 435 497 413 488 396 489 374 480 364 482 354 476 344 476 335 473 320 459 314 456 309 449 301 449 298 445 291 447 278 446 267 448z'},
  bottle: {luma: 139, d: 'M388 23 376 30 376 53 374 63 363 91 352 108 348 118 344 147 339 164 339 181 345 203 355 224 357 236 361 242 434 243 453 184 453 148 441 105 425 79 416 57 416 35 420 29 420 25 412 23z'},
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

const STILL: [number, number] = [1024, 768];
const WIDE: [number, number] = [1280, 720];

const SHOTS = {
  pack: {file: 'catalog/ecom-backpack', size: STILL, x: 0.49, y: 0.49, zoom: 1.16, part: 'pack'},
  jacket: {file: 'catalog/ecom-jacket', size: STILL, x: 0.36, y: 0.36, zoom: 1.32, part: 'jacket'},
  jean: {file: 'catalog/ecom-jacket', size: STILL, x: 0.69, y: 0.8, zoom: 2.3, part: 'denim'},
  watch: {file: 'catalog/ecom-fieldwatch', size: STILL, x: 0.55, y: 0.46, zoom: 1.05, part: 'strap'},
  keyboard: {file: 'catalog/ecom-keyboard', size: WIDE, x: 0.66, y: 0.44, zoom: 1.32, part: 'accents'},
  speaker: {file: 'catalog/life-hardware-speaker', size: WIDE, x: 0.48, y: 0.5, zoom: 1.12, part: 'grille'},
  desk: {file: 'smb/smb-cpa-bookkeeping-firm', size: WIDE, x: 0.47, y: 0.42, zoom: 1.5},
  chair: {file: 'catalog/ecom-chair-nordic', size: STILL, x: 0.455, y: 0.72, zoom: 1.3, part: 'boucle'},
  lamp: {file: 'catalog/ecom-lamp-ceramic', size: STILL, x: 0.655, y: 0.47, zoom: 1.1, part: 'glaze'},
  throw: {file: 'smb/smb-interior-design-studio', size: WIDE, x: 0.28, y: 0.75, zoom: 2.2, part: 'throw'},
  kettle: {file: 'catalog/ecom-pourover', size: STILL, x: 0.2, y: 0.28, zoom: 1.5},
  cone: {file: 'catalog/ecom-pourover', size: STILL, x: 0.57, y: 0.68, zoom: 1.55},
  mugs: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.425, y: 0.57, zoom: 1.75, part: 'mugs'},
  bowls: {file: 'catalog/ecom-table-oak', size: STILL, x: 0.505, y: 0.49, zoom: 2.1, part: 'nest'},
  linens: {file: 'smb/smb-cpa-bookkeeping-firm', size: WIDE, x: 0.25, y: 0.7, zoom: 1.6},
  planter: {file: 'catalog/smb-plants-monstera', size: STILL, x: 0.5, y: 0.6, zoom: 1.12, part: 'pot'},
  vase: {file: 'smb/smb-artisan-boutique-shop', size: WIDE, x: 0.33, y: 0.18, zoom: 2.5, part: 'bottle'},
} satisfies Record<string, Shot>;

type ShotId = keyof typeof SHOTS;

// ============= CATALOG =============

type Category = 'wear' | 'desk' | 'home' | 'kitchen' | 'garden';
type ColorId = 'moss' | 'rust' | 'slate' | 'sand' | 'ink' | 'marigold';
const CATEGORIES: Record<Category, string> = {
  wear: 'Packs and clothing',
  desk: 'Desk and sound',
  home: 'Furniture and light',
  kitchen: 'Kitchen',
  garden: 'Vases and planters',
};
const CATEGORY_ORDER = Object.keys(CATEGORIES) as Category[];

const COLORS: Record<ColorId, {label: string; hex: string}> = {
  moss: {label: 'Moss', hex: '#6F8652'},
  rust: {label: 'Rust', hex: '#C6572F'},
  slate: {label: 'Slate', hex: '#5A7D96'},
  sand: {label: 'Sand', hex: '#D2B07A'},
  ink: {label: 'Ink', hex: '#46535F'},
  marigold: {label: 'Marigold', hex: '#E3A32E'},
};
const COLOR_ORDER = Object.keys(COLORS) as ColorId[];

interface Product {
  id: string;
  name: string;
  category: Category;
  shot: ShotId;
  colors: ColorId[];
  /** The color it was photographed in, which needs no dye. */
  own?: ColorId;
  price: number;
  was?: number;
  rating: number;
  reviews: number;
  /** Grams. */
  weight: number;
  spec: string;
  material: string;
  bestFor: string;
  warranty: string;
  about: string;
  stock: number;
  /** Lower is newer. */
  age: number;
}

const PRODUCTS: Product[] = [
  {id: 'fell-28', name: 'Fell 28 rucksack', category: 'wear', shot: 'pack', colors: ['moss', 'rust', 'slate', 'ink'], own: 'moss', price: 265, rating: 4.8, reviews: 412, weight: 1680, spec: '28 litres', material: 'Waxed canvas, leather', bestFor: 'Weekends and commuting', warranty: 'Lifetime', about: 'Canvas that sheds rain, with leather where a pack usually wears through. A sleeve holds a 16 inch laptop.', stock: 14, age: 3},
  {id: 'hearth', name: 'Hearth speaker', category: 'desk', shot: 'speaker', colors: ['sand', 'moss', 'rust', 'ink'], own: 'sand', price: 349, rating: 4.7, reviews: 288, weight: 3400, spec: '20 hours unplugged', material: 'Aluminium, woven wool', bestFor: 'One good room', warranty: '5 years', about: 'One solid case and one brass knob. The front pulls off to wash, and the battery comes out with two screws.', stock: 22, age: 5},
  {id: 'talus', name: 'Talus selvedge jean', category: 'wear', shot: 'jean', colors: ['ink', 'slate', 'rust'], own: 'ink', price: 145, was: 180, rating: 4.4, reviews: 631, weight: 780, spec: '14 oz', material: 'Selvedge cotton', bestFor: 'Every day for years', warranty: '1 year', about: 'Woven on a narrow loom, so the edge finishes itself. Stiff for a week, then yours.', stock: 40, age: 9},
  {id: 'halo', name: 'Halo lounge chair', category: 'home', shot: 'chair', colors: ['sand', 'moss', 'rust', 'ink'], own: 'sand', price: 489, rating: 4.9, reviews: 174, weight: 14200, spec: 'Seat 42 cm high', material: 'Wool boucle, white oak', bestFor: 'Reading corners', warranty: 'Lifetime', about: 'Two bent oak loops carry a seat deep enough to sit sideways in. The covers zip off.', stock: 9, age: 2},
  {id: 'pika', name: 'Pika pour over', category: 'kitchen', shot: 'cone', colors: ['sand'], own: 'sand', price: 58, rating: 4.6, reviews: 902, weight: 640, spec: 'Two cups in 3:40', material: 'Stoneware, glass', bestFor: 'Slow mornings', warranty: '2 years', about: 'A cone that drains at its own pace and a jug that keeps the heat. The rim stays cool enough to lift.', stock: 120, age: 14},
  {id: 'scree', name: 'Scree chore jacket', category: 'wear', shot: 'jacket', colors: ['rust', 'slate', 'moss', 'ink'], own: 'rust', price: 235, rating: 4.5, reviews: 347, weight: 980, spec: 'Four pockets', material: 'Heavy cotton twill', bestFor: 'Work, then dinner', warranty: '2 years', about: 'Twill that softens in about twenty wears, with buttons you can replace. Runs half a size large.', stock: 17, age: 7},
  {id: 'lark', name: 'Lark speckled mugs, three', category: 'kitchen', shot: 'mugs', colors: ['sand', 'moss', 'rust', 'slate'], own: 'sand', price: 64, rating: 4.6, reviews: 519, weight: 1050, spec: '300 ml each', material: 'Stoneware', bestFor: 'Tea and strong coffee', warranty: '2 years', about: 'The handle takes three fingers. Iron in the clay makes the specks, so no two match.', stock: 63, age: 4},
  {id: 'drift', name: 'Drift table lamp', category: 'home', shot: 'lamp', colors: ['marigold', 'moss', 'slate', 'ink'], own: 'marigold', price: 189, was: 219, rating: 4.3, reviews: 256, weight: 2900, spec: 'Dims to 1%', material: 'Stoneware, linen', bestFor: 'Bedside and hall', warranty: '5 years', about: 'The shade is pleated by hand and turns the light the color of late afternoon. Turn the neck to dim it.', stock: 31, age: 10},
  {id: 'clerk', name: 'Clerk desk lamp', category: 'desk', shot: 'desk', colors: ['marigold'], own: 'marigold', price: 295, rating: 4.7, reviews: 98, weight: 3260, spec: '41 cm tall', material: 'Solid brass', bestFor: 'Paper and late nights', warranty: 'Lifetime', about: 'The shade tips to put light on the page and not in your eyes. Left without lacquer, so it darkens as you use it.', stock: 0, age: 6},
  {id: 'billy', name: 'Billy gooseneck kettle', category: 'kitchen', shot: 'kettle', colors: ['ink'], own: 'ink', price: 142, rating: 4.7, reviews: 1240, weight: 1320, spec: '900 ml', material: 'Matte black steel', bestFor: 'Pouring slowly', warranty: '5 years', about: 'The neck pours a stream as thin as a pencil. Heats to the degree and holds there for an hour.', stock: 85, age: 15},
  {id: 'swift', name: 'Swift nesting bowls, three', category: 'kitchen', shot: 'bowls', colors: ['sand', 'slate', 'moss', 'rust'], price: 74, rating: 4.4, reviews: 141, weight: 1810, spec: 'To 26 cm across', material: 'Stoneware', bestFor: 'Salad, dough, eggs', warranty: '2 years', about: 'Three sizes that stack into the space of the largest. The rims are glazed twice, where bowls chip.', stock: 26, age: 11},
  {id: 'ember', name: 'Ember field watch', category: 'wear', shot: 'watch', colors: ['rust', 'moss', 'slate', 'ink'], price: 395, rating: 4.8, reviews: 733, weight: 71, spec: '68 hours wound', material: 'Titanium, leather', bestFor: 'Reading at a glance', warranty: '5 years', about: 'It winds itself as you walk, and the numerals still glow at five in the morning. The color is the strap.', stock: 54, age: 1},
  {id: 'tessera', name: 'Tessera 75 keyboard', category: 'desk', shot: 'keyboard', colors: ['moss', 'rust', 'slate', 'marigold'], own: 'moss', price: 189, rating: 4.6, reviews: 164, weight: 1390, spec: '63 keys, one knob', material: 'Brushed aluminium', bestFor: 'Long days of typing', warranty: '5 years', about: 'Heavy enough that it never moves. Every switch pulls out by hand. The color is the accent keys.', stock: 12, age: 8},
  {id: 'fringe', name: 'Fringe throw', category: 'home', shot: 'throw', colors: ['sand', 'moss', 'slate', 'ink'], own: 'sand', price: 129, was: 149, rating: 4.7, reviews: 226, weight: 1090, spec: '130 by 180 cm', material: 'Lambswool', bestFor: 'Sofas and cold cars', warranty: '2 years', about: 'A loose weave that traps warm air without the weight. Washed before it ships, so it will not shrink on you.', stock: 8, age: 12},
  {id: 'linens', name: 'Table linens, five', category: 'kitchen', shot: 'linens', colors: ['sand'], own: 'sand', price: 98, rating: 4.5, reviews: 305, weight: 620, spec: '50 by 70 cm', material: 'Washed flax', bestFor: 'Tables that get used', warranty: '1 year', about: 'Heavy cloths that need no iron. Five to a set, because one is always in the wash.', stock: 0, age: 13},
  {id: 'terrace', name: 'Terrace planter', category: 'garden', shot: 'planter', colors: ['rust', 'sand', 'slate', 'ink'], own: 'rust', price: 48, rating: 4.6, reviews: 119, weight: 3340, spec: '30 cm across', material: 'Terracotta', bestFor: 'Big leaves by a window', warranty: '2 years', about: 'Left unglazed inside so roots can breathe, with a hole and a saucer. The monstera is not included.', stock: 6, age: 16},
  {id: 'smoke', name: 'Smoke fired vase', category: 'garden', shot: 'vase', colors: ['sand', 'rust', 'moss', 'ink'], own: 'sand', price: 86, rating: 4.4, reviews: 208, weight: 1410, spec: '28 cm tall', material: 'Stoneware', bestFor: 'One tall branch', warranty: '2 years', about: 'Fired in sawdust, so the smoke marks the shoulder of each one differently. Watertight.', stock: 37, age: 17},
];

const PRICE_CAP = 500;
const BUCKET = 50;
const COMPARE_MAX = 3;

type Sort = 'featured' | 'newest' | 'low' | 'high' | 'rating' | 'light';
const SORTS: Array<{value: Sort; label: string}> = [
  {value: 'featured', label: 'Featured'},
  {value: 'newest', label: 'Newest'},
  {value: 'low', label: 'Price, low to high'},
  {value: 'high', label: 'Price, high to low'},
  {value: 'rating', label: 'Best rated'},
  {value: 'light', label: 'Lightest'},
];

const SORTERS: Record<Sort, (a: Product, b: Product) => number> = {
  featured: () => 0,
  newest: (a, b) => a.age - b.age,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  light: (a, b) => a.weight - b.weight,
};

interface Filters {
  categories: Category[];
  colors: ColorId[];
  price: [number, number];
  inStock: boolean;
  onSale: boolean;
}

const NO_FILTERS: Filters = {
  categories: [],
  colors: [],
  price: [0, PRICE_CAP],
  inStock: false,
  onSale: false,
};

function passes(product: Product, filters: Filters, skip?: keyof Filters) {
  const {categories, colors, price} = filters;
  return (
    (skip === 'categories' || !categories.length || categories.includes(product.category)) &&
    (skip === 'colors' || !colors.length || product.colors.some(id => colors.includes(id))) &&
    (skip === 'price' || (product.price >= price[0] && product.price <= price[1])) &&
    (skip === 'inStock' || !filters.inStock || product.stock > 0) &&
    (skip === 'onSale' || !filters.onSale || product.was !== undefined)
  );
}

const flip = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter(other => other !== item) : [...list, item];

const grams = (g: number) => (g >= 1000 ? \`\${(g / 1000).toFixed(2)} kg\` : \`\${g} g\`);

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#2C6442, #8FD0A5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06210F)',
  '--color-text-accent': 'light-dark(#2C6442, #8FD0A5)',
  '--rs-tile': 'light-dark(#EDF1EE, #2A2C2B)',
  '--rs-chip': 'light-dark(rgba(255, 255, 255, 0.92), rgba(24, 26, 25, 0.86))',
  '--rs-bar': 'light-dark(#CBD5CE, #4A4F4C)',
  '--rs-sale': 'light-dark(#B23A1D, #FF9B7D)',
} as CSSProperties;

const NARROW = '@media (max-width: 959px)';
const PHONE = '@media (max-width: 639px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {
    display: 'grid',
    gridTemplateColumns: {default: '248px minmax(0, 520px) 1fr', [NARROW]: '1fr auto'},
    alignItems: 'center',
    columnGap: 'var(--spacing-4)',
    rowGap: 'var(--spacing-3)',
  },
  brand: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minWidth: 0},
  brandMark: {width: 30, height: 30, flexShrink: 0},
  searchCell: {
    display: 'flex',
    gap: 'var(--spacing-2)',
    gridColumn: {default: 'auto', [NARROW]: '1 / -1'},
    gridRow: {default: 'auto', [NARROW]: 2},
  },
  headerEnd: {display: 'flex', justifyContent: 'flex-end'},
  // ---- cart ----
  cart: {display: 'grid', gap: 'var(--spacing-3)', width: 'min(340px, calc(100vw - 56px))'},
  cartRow: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
  },
  cartArt: {width: 64, height: 48, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  cartName: {fontWeight: 600},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  stepperCount: {minWidth: 20, textAlign: 'center', fontVariantNumeric: 'tabular-nums'},
  cartFoot: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlockStart: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  // ---- filters ----
  rail: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)'},
  groupTitle: {
    display: 'flex',
    justifyContent: 'space-between',
    margin: 0,
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 13,
    lineHeight: '20px',
    fontWeight: 600,
  },
  groupValue: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  facetRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    minHeight: {default: 32, [NARROW]: 44},
  },
  facetCount: {fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  bars: {display: 'flex', alignItems: 'flex-end', gap: 3, height: 60, paddingInline: 8, marginBlockEnd: 2},
  bar: {
    flexGrow: 1,
    flexBasis: 0,
    borderStartStartRadius: 3,
    borderStartEndRadius: 3,
    backgroundColor: 'var(--rs-bar)',
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '220ms', [CALM]: '0ms'},
  },
  barOn: {backgroundColor: 'var(--color-accent)'},
  swatches: {display: 'flex', flexWrap: 'wrap', gap: 10},
  colorChip: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 28, [NARROW]: 38},
    height: {default: 28, [NARROW]: 38},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    color: '#FFFFFF',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: 2,
  },
  colorChipOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-accent)'},
  colorChipOff: {opacity: 0.3},
  switches: {display: 'grid', gap: 'var(--spacing-3)'},
  // ---- product area ----
  area: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    backgroundColor: 'var(--color-background-surface)',
  },
  scroller: {flexGrow: 1, minHeight: 0, overflowY: 'auto'},
  inner: {
    maxWidth: 1320,
    marginInline: 'auto',
    paddingBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-10)',
    paddingInline: {default: 'var(--spacing-6)', [NARROW]: 'var(--spacing-4)'},
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-4)',
  },
  count: {
    margin: 0,
    marginInlineEnd: 'auto',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 20, [PHONE]: 17},
    lineHeight: '28px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  tokens: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBlockEnd: 'var(--spacing-4)'},
  grid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fill, minmax(232px, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    rowGap: 'var(--spacing-8)',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  tile: {position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0},
  tileArt: {
    '--zoom': {default: '1', [HOVER]: {default: '1', ':hover': '1.04'}, [CALM]: '1'},
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--rs-tile)',
    cursor: 'pointer',
    overflow: 'hidden',
    outline: RING,
    outlineOffset: 2,
  },
  art: {position: 'relative', display: 'block', width: '100%', aspectRatio: '4 / 3', borderRadius: 'inherit'},
  artOut: {opacity: 0.55},
  tileFlag: {
    position: 'absolute',
    insetBlockStart: {default: 10, [PHONE]: 8},
    insetInlineStart: {default: 10, [PHONE]: 8},
    paddingBlock: 4,
    paddingInline: 9,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--rs-chip)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    pointerEvents: 'none',
  },
  saleInk: {color: 'var(--rs-sale)'},
  quiet: {color: 'var(--color-text-secondary)', fontWeight: 400},
  heart: {
    position: 'absolute',
    insetBlockStart: {default: 6, [PHONE]: 2},
    insetInlineEnd: {default: 6, [PHONE]: 2},
    display: 'grid',
    placeItems: 'center',
    width: {default: 32, [PHONE]: 40},
    height: {default: 32, [PHONE]: 40},
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'var(--rs-chip)', ':hover': 'var(--color-background-surface)'},
    color: 'var(--color-text-primary)',
    cursor: 'pointer',
    outline: RING,
  },
  heartOn: {color: 'var(--rs-sale)'},
  tileHead: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
  },
  name: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 600,
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textDecorationColor: 'var(--color-border-emphasized)',
    textUnderlineOffset: 3,
    outline: RING,
    outlineOffset: 2,
  },
  price: {whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  was: {
    marginInlineStart: 6,
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
    textDecorationLine: 'line-through',
  },
  tileSpec: {marginBlockStart: 2, fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tileMeta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockStart: 'var(--spacing-1)',
    minHeight: 24,
  },
  rating: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 13,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  star: {color: '#E3A32E', flexShrink: 0},
  dots: {display: 'flex', marginInline: -5},
  dotHit: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  dot: {width: 13, height: 13, borderRadius: 7},
  dotOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 3.5px var(--color-text-primary)'},
  tileFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    marginBlockStart: 'auto',
    paddingBlockStart: 'var(--spacing-3)',
  },
  desktopOnly: {display: {default: 'block', [PHONE]: 'none'}},
  // ---- list ----
  list: {listStyle: 'none', margin: 0, padding: 0},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '112px minmax(0, 1fr) 76px 104px 104px 124px',
      [NARROW]: '96px minmax(0, 1fr) 96px 124px',
      [PHONE]: '88px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  wideCell: {display: {default: 'block', [NARROW]: 'none'}, fontVariantNumeric: 'tabular-nums', textAlign: 'end'},
  rowPrice: {fontSize: 15, fontWeight: 600, textAlign: 'end'},
  rowAction: {display: {default: 'flex', [PHONE]: 'none'}, justifyContent: 'flex-end'},
  empty: {display: 'grid', placeItems: 'center', minHeight: 460},
  // ---- compare ----
  tray: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: {default: 'var(--spacing-6)', [NARROW]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  slot: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    height: 52,
    width: {default: 220, [NARROW]: 68},
    boxSizing: 'border-box',
    paddingInlineEnd: {default: 'var(--spacing-1)', [NARROW]: 0},
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--rs-tile)',
    overflow: 'hidden',
  },
  slotEmpty: {
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    color: 'var(--color-text-secondary)',
    fontSize: 13,
  },
  slotArt: {width: 66, flexShrink: 0},
  slotName: {
    display: {default: 'block', [NARROW]: 'none'},
    flexGrow: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: '17px',
    fontWeight: 500,
  },
  wideOnly: {display: {default: 'block', [NARROW]: 'none'}},
  push: {marginInlineStart: 'auto'},
  table: {
    display: 'grid',
    columnGap: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    marginBlockStart: 'var(--spacing-4)',
  },
  dialog: {padding: 'var(--spacing-5)'},
  compareArt: {borderRadius: 'var(--radius-container)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  compareHead: {paddingBlockEnd: 'var(--spacing-4)'},
  compareName: {marginBlockStart: 'var(--spacing-2)', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  cell: {
    paddingBlock: 'var(--spacing-3)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontVariantNumeric: 'tabular-nums',
  },
  cellLabel: {
    gridColumn: {default: 'auto', [PHONE]: '1 / -1'},
    color: 'var(--color-text-secondary)',
    paddingBlockEnd: {default: 'var(--spacing-3)', [PHONE]: 0},
  },
  cellValue: {
    marginInlineStart: {default: 'calc(-1 * var(--spacing-5))', [PHONE]: 0},
    paddingInlineStart: {default: 'var(--spacing-5)', [PHONE]: 0},
    borderBlockStartWidth: {default: 1, [PHONE]: 0},
    paddingBlockStart: {default: 'var(--spacing-3)', [PHONE]: 2},
  },
  best: {display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: 'var(--color-text-accent)'},
  // ---- drawer ----
  drawer: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain'},
  drawerHead: {paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-5)'},
  drawerArt: {marginInline: 'var(--spacing-5)', borderRadius: 'var(--radius-container)', backgroundColor: 'var(--rs-tile)', overflow: 'hidden'},
  drawerBody: {display: 'grid', gap: 'var(--spacing-5)', padding: 'var(--spacing-5)'},
  drawerPrice: {fontSize: 24, lineHeight: '32px', fontWeight: 650, letterSpacing: '-0.01em'},
  drawerTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between'},
  about: {margin: 0, fontSize: 15, lineHeight: '24px', textWrap: 'pretty'},
  specs: {display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', margin: 0},
  specKey: {margin: 0, paddingBlock: 'var(--spacing-2)', color: 'var(--color-text-secondary)'},
  specValue: {margin: 0, paddingBlock: 'var(--spacing-2)', fontVariantNumeric: 'tabular-nums'},
  drawerActions: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-4)'},
  colorName: {marginInlineStart: 6},
  filterDrawer: {padding: 'var(--spacing-5)', overflowY: 'auto', height: '100%', boxSizing: 'border-box'},
  filterHead: {marginBlockEnd: 'var(--spacing-4)'},
});

// ============= PRODUCT ART =============

/** One product, dyed to \`color\` unless that is how it was photographed. */
function Art({product, color, isDim}: {product: Product; color: ColorId; isDim?: boolean}) {
  return (
    <span {...stylex.props(s.art, isDim && s.artOut)}>
      <Photo shot={SHOTS[product.shot]} dye={color === product.own ? null : COLORS[color].hex} />
    </span>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M4 22 12 9l4.5 7 3-4.500L26 22Z" fill="var(--color-on-accent)" />
      <path d="M12 9l2.800 4.400-2.300 1.800-2.600-2.700Z" fill="var(--color-accent)" opacity="0.45" />
    </svg>
  );
}

// ============= PIECES =============

function Price({product}: {product: Product}) {
  return (
    <span {...stylex.props(s.price)}>
      <span {...stylex.props(product.was !== undefined && s.saleInk)}>\${product.price}</span>
      {product.was !== undefined && (
        <s aria-label={\`was $\${product.was}\`} {...stylex.props(s.was)}>
          \${product.was}
        </s>
      )}
    </span>
  );
}

function Rating({product}: {product: Product}) {
  return (
    <span aria-label={\`Rated \${product.rating} from \${product.reviews} reviews\`} {...stylex.props(s.rating)}>
      <StarIcon size={14} fill="currentColor" strokeWidth={0} {...stylex.props(s.star)} />
      {product.rating.toFixed(1)}
      <span {...stylex.props(s.quiet)}>({product.reviews.toLocaleString('en-US')})</span>
    </span>
  );
}

interface ItemProps {
  product: Product;
  color: ColorId;
  isSaved: boolean;
  isCompared: boolean;
  isCompareFull: boolean;
  isNotified: boolean;
  inCart: number;
  onColor: (color: ColorId) => void;
  onOpen: () => void;
  onSave: () => void;
  onCompare: () => void;
  onAdd: () => void;
  onNotify: () => void;
}

function ColorChip({
  id,
  isOn,
  isEmpty,
  onPick,
}: {
  id: ColorId;
  isOn: boolean;
  isEmpty?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={COLORS[id].label}
      title={COLORS[id].label}
      onClick={onPick}
      {...stylex.props(s.colorChip, isOn && s.colorChipOn, isEmpty && !isOn && s.colorChipOff)}
      style={{backgroundColor: COLORS[id].hex}}>
      {isOn && <CheckIcon size={16} strokeWidth={2.5} />}
    </button>
  );
}

function ColorDots({product, color, onColor}: ItemProps) {
  return (
    <span role="radiogroup" aria-label={\`Color of \${product.name}\`} {...stylex.props(s.dots)}>
      {product.colors.map(id => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={id === color}
          aria-label={COLORS[id].label}
          title={COLORS[id].label}
          onClick={() => onColor(id)}
          {...stylex.props(s.dotHit)}>
          <span {...stylex.props(s.dot, id === color && s.dotOn)} style={{backgroundColor: COLORS[id].hex}} />
        </button>
      ))}
    </span>
  );
}

function BuyButton({product, inCart, isNotified, onAdd, onNotify, isLarge}: ItemProps & {isLarge?: boolean}) {
  const size = isLarge ? 'lg' : 'sm';
  if (product.stock === 0) {
    return (
      <Button
        size={size}
        variant="secondary"
        label={isNotified ? 'We will email you' : 'Notify me'}
        icon={isNotified ? <Icon icon={CheckIcon} size="sm" /> : undefined}
        onClick={onNotify}
      />
    );
  }
  return (
    <Button
      size={size}
      variant={isLarge ? 'primary' : 'secondary'}
      label={inCart > 0 ? \`In cart (\${inCart})\` : 'Add to cart'}
      icon={inCart > 0 ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
      onClick={onAdd}
    />
  );
}

function Tile(props: ItemProps) {
  const {product, color, isSaved, isCompared} = props;
  return (
    <li {...stylex.props(s.tile)}>
      <button
        type="button"
        aria-label={\`View \${product.name}\`}
        onClick={props.onOpen}
        {...stylex.props(s.tileArt)}>
        <Art product={product} color={color} isDim={product.stock === 0} />
      </button>
      {product.was !== undefined && (
        <span {...stylex.props(s.tileFlag, s.saleInk)}>Save \${product.was - product.price}</span>
      )}
      {product.stock === 0 && <span {...stylex.props(s.tileFlag, s.quiet)}>Back in August</span>}
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={isSaved ? \`Remove \${product.name} from saved\` : \`Save \${product.name}\`}
        onClick={props.onSave}
        {...stylex.props(s.heart, isSaved && s.heartOn)}>
        <HeartIcon size={18} fill={isSaved ? 'currentColor' : 'none'} />
      </button>
      <div {...stylex.props(s.tileHead)}>
        <button type="button" onClick={props.onOpen} {...stylex.props(s.name)}>
          {product.name}
        </button>
        <Price product={product} />
      </div>
      <div {...stylex.props(s.tileSpec)}>
        {product.spec}, {grams(product.weight)}
      </div>
      <div {...stylex.props(s.tileMeta)}>
        <Rating product={product} />
        <span {...stylex.props(s.desktopOnly)}>
          <ColorDots {...props} />
        </span>
      </div>
      <div {...stylex.props(s.tileFoot)}>
        <BuyButton {...props} />
        <span {...stylex.props(s.desktopOnly)}>
          <CheckboxInput
            size="sm"
            label="Compare"
            value={isCompared}
            isDisabled={!isCompared && props.isCompareFull}
            onChange={props.onCompare}
          />
        </span>
      </div>
    </li>
  );
}

function Row(props: ItemProps) {
  const {product, color} = props;
  return (
    <li {...stylex.props(s.row)}>
      <button type="button" aria-label={\`View \${product.name}\`} onClick={props.onOpen} {...stylex.props(s.tileArt)}>
        <Art product={product} color={color} isDim={product.stock === 0} />
      </button>
      <div>
        <button type="button" onClick={props.onOpen} {...stylex.props(s.name)}>
          {product.name}
        </button>
        <div {...stylex.props(s.tileSpec)}>
          {product.spec}. {product.bestFor}.
        </div>
        <ColorDots {...props} />
      </div>
      <span {...stylex.props(s.wideCell)}>{grams(product.weight)}</span>
      <span {...stylex.props(s.wideCell)}>
        <Rating product={product} />
      </span>
      <span {...stylex.props(s.rowPrice)}>
        <Price product={product} />
      </span>
      <span {...stylex.props(s.rowAction)}>
        <BuyButton {...props} />
      </span>
    </li>
  );
}

const COMPARE_ROWS: Array<{
  label: string;
  value: (product: Product) => string;
  /** The highest score wins the row. */
  score?: (product: Product) => number;
}> = [
  {label: 'Price', value: p => \`$\${p.price}\`, score: p => -p.price},
  {label: 'Rating', value: p => \`\${p.rating.toFixed(1)} of 5\`, score: p => p.rating},
  {label: 'Weight', value: p => grams(p.weight), score: p => -p.weight},
  {label: 'Key spec', value: p => p.spec},
  {label: 'Best for', value: p => p.bestFor},
  {label: 'Material', value: p => p.material},
  {label: 'Warranty', value: p => p.warranty},
  {label: 'Availability', value: p => (p.stock > 0 ? \`\${p.stock} in stock\` : 'Back in August')},
];

function CompareTable({products, colorOf}: {products: Product[]; colorOf: (p: Product) => ColorId}) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const columns = \`repeat(\${products.length}, minmax(0, 1fr))\`;
  return (
    <div {...stylex.props(s.table)} style={{gridTemplateColumns: isPhone ? columns : \`96px \${columns}\`}}>
      {!isPhone && <span />}
      {products.map(product => (
        <div key={product.id} {...stylex.props(s.compareHead)}>
          <div {...stylex.props(s.compareArt)}>
            <Art product={product} color={colorOf(product)} />
          </div>
          <div {...stylex.props(s.compareName)}>{product.name}</div>
        </div>
      ))}
      {COMPARE_ROWS.map(({label, value, score}) => {
        const scores = score ? products.map(score) : [];
        const top = Math.max(...scores);
        const hasWinner = scores.filter(entry => entry === top).length === 1;
        return [
          <div key={label} {...stylex.props(s.cell, s.cellLabel)}>
            {label}
          </div>,
          ...products.map((product, index) => (
            <div key={\`\${label}-\${product.id}\`} {...stylex.props(s.cell, s.cellValue)}>
              {hasWinner && scores[index] === top ? (
                <span {...stylex.props(s.best)}>
                  {value(product)}
                  <CheckIcon size={15} aria-label="best" />
                </span>
              ) : (
                value(product)
              )}
            </div>
          )),
        ];
      })}
    </div>
  );
}

function ProductDetail({onClose, ...props}: ItemProps & {onClose: (isOpen: boolean) => unknown}) {
  const {product, color} = props;
  return (
    <div {...stylex.props(s.drawer)}>
      <div {...stylex.props(s.drawerHead)}>
        <DrawerHeader title={product.name} subtitle={CATEGORIES[product.category]} onOpenChange={onClose} />
      </div>
      <div {...stylex.props(s.drawerArt)}>
        <Art product={product} color={color} />
      </div>
      <div {...stylex.props(s.drawerBody)}>
        <div {...stylex.props(s.drawerTop)}>
          <span {...stylex.props(s.drawerPrice)}>
            <Price product={product} />
          </span>
          <Rating product={product} />
        </div>
        <div>
          <h3 {...stylex.props(s.groupTitle)}>
            <span>
              Color
              <span {...stylex.props(s.groupValue, s.colorName)}>{COLORS[color].label}</span>
            </span>
          </h3>
          <div {...stylex.props(s.swatches)}>
            {product.colors.map(id => (
              <ColorChip key={id} id={id} isOn={id === color} onPick={() => props.onColor(id)} />
            ))}
          </div>
        </div>
        <p {...stylex.props(s.about)}>{product.about}</p>
        <div {...stylex.props(s.drawerActions)}>
          <BuyButton {...props} isLarge />
          <CheckboxInput
            label="Compare"
            value={props.isCompared}
            isDisabled={!props.isCompared && props.isCompareFull}
            onChange={props.onCompare}
          />
        </div>
        <dl {...stylex.props(s.specs)}>
          {COMPARE_ROWS.slice(2).map(row => [
            <dt key={row.label} {...stylex.props(s.specKey)}>
              {row.label}
            </dt>,
            <dd key={\`\${row.label}-value\`} {...stylex.props(s.specValue)}>
              {row.value(product)}
            </dd>,
          ])}
        </dl>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function ProductList() {
  const hasRail = useMediaQuery('(min-width: 960px)');
  const isPhone = useMediaQuery('(max-width: 639px)');

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('featured');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [picked, setPicked] = useState<Record<string, ColorId>>({});
  const [saved, setSaved] = useState<string[]>(['halo']);
  const [compare, setCompare] = useState<string[]>([]);
  const [notified, setNotified] = useState<string[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({billy: 1});
  const [openId, setOpenId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);

  const needle = search.trim().toLowerCase();
  const found = useMemo(
    () =>
      PRODUCTS.filter(
        p =>
          !needle ||
          \`\${p.name} \${CATEGORIES[p.category]} \${p.spec} \${p.material} \${p.bestFor}\`
            .toLowerCase()
            .includes(needle),
      ),
    [needle],
  );
  const results = found.filter(p => passes(p, filters)).sort(SORTERS[sort]);
  const countBut = (skip: keyof Filters, test: (p: Product) => boolean) =>
    found.filter(p => passes(p, filters, skip) && test(p)).length;

  const buckets = Array.from({length: PRICE_CAP / BUCKET}, (_, i) =>
    countBut('price', p => p.price >= i * BUCKET && p.price < (i + 1) * BUCKET),
  );
  const tallest = Math.max(1, ...buckets);

  /** A color filter repaints matching tiles unless the shopper chose one. */
  const colorOf = (product: Product): ColorId =>
    picked[product.id] ??
    product.colors.find(id => filters.colors.includes(id)) ??
    product.colors[0];

  const byId = (id: string) => PRODUCTS.find(p => p.id === id)!;
  const change = (patch: Partial<Filters>) => setFilters(current => ({...current, ...patch}));
  const [low, high] = filters.price;
  const isPriced = low > 0 || high < PRICE_CAP;
  const activeCount =
    filters.categories.length +
    filters.colors.length +
    (isPriced ? 1 : 0) +
    (filters.inStock ? 1 : 0) +
    (filters.onSale ? 1 : 0);

  const lines = Object.entries(cart).filter(([, count]) => count > 0);
  const cartCount = lines.reduce((sum, [, count]) => sum + count, 0);
  const subtotal = lines.reduce((sum, [id, count]) => sum + byId(id).price * count, 0);
  const setCount = (id: string, count: number) => setCart(all => ({...all, [id]: Math.max(0, count)}));

  const itemProps = (product: Product): ItemProps => ({
    product,
    color: colorOf(product),
    isSaved: saved.includes(product.id),
    isCompared: compare.includes(product.id),
    isCompareFull: compare.length >= COMPARE_MAX,
    isNotified: notified.includes(product.id),
    inCart: cart[product.id] ?? 0,
    onColor: color => setPicked(all => ({...all, [product.id]: color})),
    onOpen: () => {
      setOpenId(product.id);
      setIsDrawerOpen(true);
    },
    onSave: () => setSaved(list => flip(list, product.id)),
    onCompare: () => setCompare(list => flip(list, product.id)),
    onAdd: () => setCount(product.id, (cart[product.id] ?? 0) + 1),
    onNotify: () => setNotified(list => flip(list, product.id)),
  });

  const clear = () => {
    setFilters(NO_FILTERS);
    setSearch('');
  };

  const rail = (
    <div {...stylex.props(s.rail)}>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>Category</h2>
        {CATEGORY_ORDER.map(id => (
          <div key={id} {...stylex.props(s.facetRow)}>
            <CheckboxInput
              label={CATEGORIES[id]}
              value={filters.categories.includes(id)}
              onChange={() => change({categories: flip(filters.categories, id)})}
            />
            <span {...stylex.props(s.facetCount)}>{countBut('categories', p => p.category === id)}</span>
          </div>
        ))}
      </section>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>
          Price
          <span {...stylex.props(s.groupValue)}>
            \${low} to \${high}
          </span>
        </h2>
        <div aria-hidden {...stylex.props(s.bars)}>
          {buckets.map((count, i) => (
            <span
              key={i}
              title={\`\${count} from $\${i * BUCKET} to $\${(i + 1) * BUCKET}\`}
              {...stylex.props(s.bar, (i + 1) * BUCKET > low && i * BUCKET < high && s.barOn)}
              style={{height: count ? \`\${(count / tallest) * 100}%\` : 2}}
            />
          ))}
        </div>
        <Slider
          label="Price range"
          isLabelHidden
          valueDisplay="none"
          min={0}
          max={PRICE_CAP}
          step={10}
          value={filters.price}
          formatValue={value => \`$\${value}\`}
          onChange={(price: [number, number]) => change({price})}
        />
      </section>
      <section>
        <h2 {...stylex.props(s.groupTitle)}>Color</h2>
        <div {...stylex.props(s.swatches)}>
          {COLOR_ORDER.map(id => (
            <ColorChip
              key={id}
              id={id}
              isOn={filters.colors.includes(id)}
              isEmpty={countBut('colors', p => p.colors.includes(id)) === 0}
              onPick={() => change({colors: flip(filters.colors, id)})}
            />
          ))}
        </div>
      </section>
      <section {...stylex.props(s.switches)}>
        <Switch
          label="In stock"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={filters.inStock}
          onChange={inStock => change({inStock})}
        />
        <Switch
          label="On sale"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={filters.onSale}
          onChange={onSale => change({onSale})}
        />
      </section>
    </div>
  );

  const cartPanel = (
    <div {...stylex.props(s.cart)}>
      {lines.length === 0 && <span {...stylex.props(s.quiet)}>Your cart is empty.</span>}
      {lines.map(([id, count]) => {
        const product = byId(id);
        const color = colorOf(product);
        return (
          <div key={id} {...stylex.props(s.cartRow)}>
            <div {...stylex.props(s.cartArt)}>
              <Art product={product} color={color} />
            </div>
            <div>
              <div {...stylex.props(s.cartName)}>{product.name}</div>
              <div {...stylex.props(s.tileSpec)}>
                {COLORS[color].label}, \${product.price}
              </div>
            </div>
            <div {...stylex.props(s.stepper)}>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`One less \${product.name}\`}
                icon={<Icon icon={MinusIcon} size="sm" />}
                onClick={() => setCount(id, count - 1)}
              />
              <span {...stylex.props(s.stepperCount)}>{count}</span>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`One more \${product.name}\`}
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setCount(id, count + 1)}
              />
            </div>
          </div>
        );
      })}
      {lines.length > 0 && (
        <div {...stylex.props(s.cartFoot)}>
          <span>Subtotal</span>
          <span>\${subtotal.toLocaleString('en-US')}</span>
        </div>
      )}
    </div>
  );

  const tray = compare.length > 0 && (
    <div role="region" aria-label="Compare" {...stylex.props(s.tray)}>
      {Array.from({length: COMPARE_MAX}, (_, i) => {
        const id = compare[i];
        if (!id) {
          return (
            <div key={i} {...stylex.props(s.slot, s.slotEmpty)}>
              <span {...stylex.props(s.wideOnly)}>Pick another</span>
            </div>
          );
        }
        const product = byId(id);
        return (
          <div key={id} {...stylex.props(s.slot)}>
            <span {...stylex.props(s.slotArt)}>
              <Art product={product} color={colorOf(product)} />
            </span>
            <span {...stylex.props(s.slotName)}>{product.name}</span>
            <span {...stylex.props(s.wideOnly)}>
              <IconButton
                size="sm"
                variant="ghost"
                label={\`Stop comparing \${product.name}\`}
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => setCompare(list => flip(list, id))}
              />
            </span>
          </div>
        );
      })}
      <span {...stylex.props(s.push)} />
      <span {...stylex.props(s.desktopOnly)}>
        <Button variant="ghost" label="Clear" onClick={() => setCompare([])} />
      </span>
      <Button
        variant="primary"
        label={compare.length > 1 ? \`Compare \${compare.length}\` : 'Compare'}
        isDisabled={compare.length < 2}
        onClick={() => setIsComparing(true)}
      />
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BrandMark />
                <Heading level={1} style={{fontSize: 17, lineHeight: '24px'}}>
                  Ridgeline Supply
                </Heading>
              </div>
              <div role="search" {...stylex.props(s.searchCell)}>
                <TextInput
                  label="Search products"
                  isLabelHidden
                  width="100%"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search packs, lamps, mugs"
                  startIcon={SearchIcon}
                  hasClear
                  autoComplete="off"
                />
                {!hasRail && (
                  <Button
                    variant="secondary"
                    style={{flexShrink: 0}}
                    label={activeCount ? \`Filters (\${activeCount})\` : 'Filters'}
                    icon={<Icon icon={SlidersHorizontalIcon} size="sm" />}
                    onClick={() => setIsFiltering(true)}
                  />
                )}
              </div>
              <div {...stylex.props(s.headerEnd)}>
                <Popover placement="below" alignment="end" label="Cart" padding={4} content={cartPanel}>
                  <Button
                    variant="ghost"
                    label={\`Cart, \${cartCount} items\`}
                    icon={<Icon icon={ShoppingBagIcon} size="sm" />}
                    endContent={<Badge label={cartCount} variant="neutral" />}>
                    Cart
                  </Button>
                </Popover>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          hasRail ? (
            <LayoutPanel hasDivider width={264} padding={4} role="complementary" label="Filters">
              {rail}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.area)}>
              <div {...stylex.props(s.scroller)}>
                <div {...stylex.props(s.inner)}>
                  <div {...stylex.props(s.toolbar)}>
                    <h2 aria-live="polite" {...stylex.props(s.count)}>
                      {results.length} {results.length === 1 ? 'product' : 'products'}
                    </h2>
                    <Selector
                      label="Sort products"
                      isLabelHidden
                      width={isPhone ? 148 : 184}
                      value={sort}
                      onChange={value => setSort(value as Sort)}
                      options={SORTS}
                    />
                    <SegmentedControl
                      label="Layout"
                      value={view}
                      onChange={value => setView(value as 'grid' | 'list')}>
                      <SegmentedControlItem
                        value="grid"
                        label="Grid"
                        isLabelHidden
                        icon={<Icon icon={LayoutGridIcon} size="sm" />}
                      />
                      <SegmentedControlItem
                        value="list"
                        label="List"
                        isLabelHidden
                        icon={<Icon icon={TextAlignJustifyIcon} size="sm" />}
                      />
                    </SegmentedControl>
                  </div>
                  {activeCount > 0 && (
                    <div {...stylex.props(s.tokens)}>
                      {filters.categories.map(id => (
                        <Token
                          key={id}
                          label={CATEGORIES[id]}
                          onRemove={() => change({categories: flip(filters.categories, id)})}
                        />
                      ))}
                      {isPriced && (
                        <Token label={\`$\${low} to $\${high}\`} onRemove={() => change({price: [0, PRICE_CAP]})} />
                      )}
                      {filters.colors.map(id => (
                        <Token
                          key={id}
                          label={COLORS[id].label}
                          onRemove={() => change({colors: flip(filters.colors, id)})}
                        />
                      ))}
                      {filters.inStock && <Token label="In stock" onRemove={() => change({inStock: false})} />}
                      {filters.onSale && <Token label="On sale" onRemove={() => change({onSale: false})} />}
                      <Button size="sm" variant="ghost" label="Clear all" onClick={() => setFilters(NO_FILTERS)} />
                    </div>
                  )}
                  {results.length === 0 ? (
                    <div {...stylex.props(s.empty)}>
                      <EmptyState
                        icon={<Icon icon={PackageSearchIcon} size="lg" color="secondary" />}
                        title={found.length === 0 ? \`We do not carry “\${search.trim()}”\` : 'Nothing fits all of that'}
                        description={
                          found.length === 0
                            ? 'Try a broader word, such as lamp or mug.'
                            : 'Remove a filter or widen the price range.'
                        }
                        actions={<Button variant="secondary" label="Clear everything" onClick={clear} />}
                      />
                    </div>
                  ) : (
                    <ul {...stylex.props(view === 'grid' ? s.grid : s.list)}>
                      {results.map(product =>
                        view === 'grid' ? (
                          <Tile key={product.id} {...itemProps(product)} />
                        ) : (
                          <Row key={product.id} {...itemProps(product)} />
                        ),
                      )}
                    </ul>
                  )}
                </div>
              </div>
              {tray}
            </div>

            <Dialog
              isOpen={isComparing}
              onOpenChange={setIsComparing}
              width="min(860px, calc(100vw - 24px))"
              maxHeight="88dvh"
              padding={0}>
              <div {...stylex.props(s.dialog)}>
                <DialogHeader title="Compare" onOpenChange={setIsComparing} />
                <CompareTable products={compare.map(byId)} colorOf={colorOf} />
              </div>
            </Dialog>

            <Drawer
              isOpen={isDrawerOpen}
              onOpenChange={setIsDrawerOpen}
              side="end"
              width={440}
              padding={0}
              experimental={{isFullWidthOnMobile: true}}
              label={openId ? byId(openId).name : 'Product'}>
              {openId && <ProductDetail {...itemProps(byId(openId))} onClose={setIsDrawerOpen} />}
            </Drawer>

            {!hasRail && (
              <Drawer
                isOpen={isFiltering}
                onOpenChange={setIsFiltering}
                side="end"
                width={320}
                padding={0}
                label="Filters">
                <div {...stylex.props(s.filterDrawer)}>
                  <div {...stylex.props(s.filterHead)}>
                    <DrawerHeader
                      title="Filters"
                      subtitle={\`\${results.length} products\`}
                      onOpenChange={setIsFiltering}
                    />
                  </div>
                  {rail}
                </div>
              </Drawer>
            )}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};