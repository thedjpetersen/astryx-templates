var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Magazine Flatplan Board: all 48 pages of an issue laid out on a table, to be
 * shuffled until it is right.
 *
 * Frame: LayoutHeader (magazine, what to highlight, undo, print) |
 * LayoutContent: the pages as facing pairs, then a side column with the chosen
 * pair up close and what still has to be fixed.
 *
 * Pages are drawn, not described: every story and every advert has its own
 * small layout, and the bar under a page is the color of its section. Drag a
 * pair onto another to swap them, or switch to single pages and swap those.
 * Page numbers belong to the place, not the page, so they stay put.
 *
 * A magazine has rules. An advertiser who paid for a right-hand page must get
 * one, a two-page advert must face itself, stories run in order, two adverts
 * don't face each other, and whisky doesn't face a story about giving up
 * drink. The board checks all of them after every move, rings the pages in
 * trouble, and works out the nearest swap that would put each one right. The
 * issue can go to print when the list is empty.
 *
 * Responsive contract:
 * - >1080px: five pairs a row, side column beside them.
 * - <=1080px: what to fix comes first, then as many pairs as fit, and the
 *   chosen pair stays in a bar at the bottom.
 *
 * Fixture policy: one authored issue. No clocks, no randomness, no network
 * assets.
 */

import {useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ArrowLeftIcon, ArrowLeftRightIcon, ArrowRightIcon, CheckIcon, Undo2Icon} from 'lucide-react';

// ============= PAGE ART =============

/** Lines of text, in a 60 by 80 page. */
function Lines({x, y, w, n, step = 3.2}: {x: number; y: number; w: number; n: number; step?: number}) {
  return <path d={Array.from({length: n}, (_, i) => \`M\${x} \${y + i * step}h\${i === n - 1 ? w * 0.6 : w}\`).join('')} stroke="#1D1D1F" strokeOpacity="0.32" strokeWidth="1.300" />;
}

function Head({x, y, text, size = 7, fill = '#1D1D1F'}: {x: number; y: number; text: string; size?: number; fill?: string}) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} {...stylex.props(s.artHead)}>
      {text}
    </text>
  );
}

const Loom = ({y = 0}: {y?: number}) => (
  <g transform={\`translate(0 \${y})\`}>
    <path d="M8 10h44v4H8zM8 46h44v4H8zM8 10h4v44H8zM48 10h4v44h-4z" fill="#6E4427" />
    <path d="M15 14v32M19 14v32M23 14v32M27 14v32M31 14v32M35 14v32M39 14v32M43 14v32" stroke="#F5E6CF" strokeWidth="1.200" />
    <path d="M14 34h32v12H14z" fill="#2F6FDB" />
    <path d="M14 38h32M14 42h32" stroke="#F2B632" strokeWidth="1.800" />
  </g>
);

const Door = ({x, y, w, h, fill}: {x: number; y: number; w: number; h: number; fill: string}) => (
  <g>
    <rect x={x} y={y} width={w} height={h} fill={fill} />
    <rect x={x + w * 0.18} y={y + h * 0.1} width={w * 0.64} height={h * 0.32} fill="#FFFFFF" opacity="0.28" />
    <rect x={x + w * 0.18} y={y + h * 0.52} width={w * 0.64} height={h * 0.36} fill="#FFFFFF" opacity="0.28" />
    <circle cx={x + w * 0.84} cy={y + h * 0.5} r={w * 0.06} fill="#FFE08A" />
  </g>
);

const Joint = ({x, y, turn = 0}: {x: number; y: number; turn?: number}) => (
  <g transform={\`translate(\${x} \${y}) rotate(\${turn} 10 8)\`}>
    <path d="M0 0h9l3 4-3 4 3 4-3 4H0Z" fill="#D9A766" />
    <path d="M20 0h-9l3 4-3 4 3 4-3 4h9Z" fill="#9C6B38" />
  </g>
);

const ART: Record<string, ReactNode> = {
  cover: (
    <>
      <path d="M0 0h60v80H0z" fill="#E4572E" />
      <circle cx="30" cy="48" r="21" fill="#F7C548" />
      <path d="M17 60c0-14 4-22 13-22s13 8 13 22c-6 6-20 6-26 0Z" fill="#1D1D1F" />
      <path d="M20 44c4-3 16-3 20 0M18 50c6-3 18-3 24 0M17 56c8-3 18-3 26 0" stroke="#F4EFE6" strokeWidth="1.800" fill="none" />
      <path d="M43 46c9-3 9 12-1 11" stroke="#1D1D1F" strokeWidth="3.200" fill="none" />
      <Head x={5} y={17} text="Ottavo" size={13} fill="#FFFFFF" />
    </>
  ),
  car1: (
    <>
      <path d="M0 0h60v80H0z" fill="#F3B49B" />
      <path d="M0 52h60v28H0z" fill="#4B5D67" />
      <path d="M12 52c2-9 10-12 22-13l12-11h14v32H12Z" fill="#B3202C" />
      <path d="M40 39l8-8h12v8Z" fill="#CFE6F2" />
      <circle cx="28" cy="59" r="8" fill="#17181B" />
      <circle cx="28" cy="59" r="3.500" fill="#C9CED3" />
      <Head x={5} y={12} text="Halcyon" fill="#5A1A1A" />
    </>
  ),
  car2: (
    <>
      <path d="M0 0h60v80H0z" fill="#F3B49B" />
      <circle cx="44" cy="18" r="8" fill="#FFF0C2" />
      <path d="M0 52h60v28H0z" fill="#4B5D67" />
      <path d="M0 28h16l13 11c12 1 18 5 19 13v8H0Z" fill="#B3202C" />
      <path d="M0 31h14l9 8H0Z" fill="#CFE6F2" />
      <circle cx="33" cy="59" r="8" fill="#17181B" />
      <circle cx="33" cy="59" r="3.500" fill="#C9CED3" />
      <path d="M8 74h30" stroke="#FFFFFF" strokeWidth="1.600" />
    </>
  ),
  contents: (
    <>
      <Head x={5} y={13} text="Inside" size={9} />
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i}>
          <Head x={5} y={25 + i * 11} text={['16', '24', '30', '37', '45'][i]} size={6.500} fill={['#2F6FDB', '#2F6FDB', '#2F6FDB', '#2B9A66', '#8A56C9'][i]} />
          <Lines x={17} y={21 + i * 11} w={36} n={2} />
        </g>
      ))}
    </>
  ),
  plane: (
    <>
      <path d="M0 0h60v80H0z" fill="#2F8FD0" />
      <path d="M0 60c10-8 20-4 26 0s20 4 34-4v24H0Z" fill="#FFFFFF" />
      <path d="M10 44 48 24c5-2 8 2 4 5L36 41l4 16-4 1-8-12-10 5-1 7-3 1-2-9-7-5 2-2Z" fill="#F4F6F8" />
      <path d="M36 41l4 16-4 1-8-12Z" fill="#C9D6E0" />
      <Head x={5} y={13} text="Arcadia" fill="#FFFFFF" />
    </>
  ),
  editor: (
    <>
      <circle cx="17" cy="21" r="11" fill="#F7C548" />
      <circle cx="17" cy="19" r="5" fill="#8C5A3E" />
      <path d="M8 29c1-5 4-6 9-6s8 1 9 6c-5 4-13 4-18 0Z" fill="#1D1D1F" />
      <path d="M12 18c0-5 2-6 5-6s5 1 5 6c-3-3-7-3-10 0Z" fill="#1D1D1F" />
      <Lines x={6} y={39} w={22} n={11} />
      <Lines x={32} y={13} w={22} n={19} />
    </>
  ),
  makers: (
    <>
      <Head x={5} y={12} text="Who made this" size={6} />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <g key={i} transform={\`translate(\${6 + (i % 2) * 26} \${18 + Math.floor(i / 2) * 20})\`}>
          <circle cx="6" cy="6" r="6" fill={['#E4572E', '#2F6FDB', '#F7C548', '#2B9A66', '#8A56C9', '#D98CA6'][i]} />
          <circle cx="6" cy="5" r="2.600" fill={['#C98B63', '#7B4D35', '#E3B592', '#A56C4C', '#E3B592', '#5C3A28'][i]} />
          <Lines x={14} y={4} w={9} n={3} />
        </g>
      ))}
    </>
  ),
  things1: (
    <>
      <Head x={5} y={12} text="Things we like" size={6} />
      <path d="M6 18h22v26H6z" fill="#F4D7C9" />
      <path d="M12 26h10v8a5 5 0 0 1-10 0Z" fill="#E4572E" />
      <path d="M22 28c4 0 4 5 0 5" stroke="#E4572E" strokeWidth="1.600" fill="none" />
      <path d="M32 18h22v16H32z" fill="#CFE3D8" />
      <path d="M37 30l8-9 8 9Z" fill="#2B9A66" />
      <path d="M32 50h22v24H32z" fill="#D9E3F7" />
      <circle cx="43" cy="62" r="7" fill="#2F6FDB" />
      <circle cx="43" cy="62" r="2.500" fill="#D9E3F7" />
      <Lines x={6} y={49} w={22} n={8} />
      <Lines x={32} y={38} w={22} n={3} />
    </>
  ),
  things2: (
    <>
      <path d="M6 8h48v28H6z" fill="#FBE6B5" />
      <path d="M16 30V16h6v14zM26 30V13h6v17zM36 30V18h6v12z" fill="#E4572E" />
      <path d="M12 30h36" stroke="#1D1D1F" strokeWidth="1.600" />
      <Lines x={6} y={42} w={22} n={10} />
      <path d="M32 41h22v33H32z" fill="#E7DDF5" />
      <path d="M38 66c0-16 12-16 11-2M36 66h15" stroke="#8A56C9" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  buttons: (
    <>
      <path d="M0 0h60v44H0z" fill="#234E52" />
      {Array.from({length: 15}, (_, i) => (
        <g key={i} transform={\`translate(\${8 + (i % 5) * 11} \${9 + Math.floor(i / 5) * 13})\`}>
          <circle r="4.600" fill={['#F7C548', '#F4EFE6', '#E4572E', '#7FC8A9', '#D98CA6'][(i * 2) % 5]} />
          <circle cx="-1.200" r="0.900" fill="#234E52" />
          <circle cx="1.200" r="0.900" fill="#234E52" />
        </g>
      ))}
      <Head x={5} y={54} text="A shop for buttons" size={5} />
      <Lines x={5} y={60} w={23} n={6} />
      <Lines x={32} y={60} w={23} n={6} />
    </>
  ),
  glasses: (
    <>
      <path d="M0 0h60v80H0z" fill="#F6D44A" />
      <circle cx="18" cy="42" r="11" fill="#1D1D1F" />
      <circle cx="42" cy="42" r="11" fill="#1D1D1F" />
      <path d="M12 38l6-5M36 38l6-5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M28 40c1-3 3-3 4 0M7 40l-7-3M53 40l7-3" stroke="#1D1D1F" strokeWidth="3" fill="none" />
      <Head x={5} y={72} text="Solstice" />
    </>
  ),
  watch: (
    <>
      <path d="M0 0h60v80H0z" fill="#12233A" />
      <path d="M22 0h16l-2 24H24ZM24 56h12l2 24H22Z" fill="#8A5A33" />
      <circle cx="30" cy="40" r="19" fill="#D9B25C" />
      <circle cx="30" cy="40" r="15.500" fill="#F7F3E8" />
      <path d="M30 27v3M30 50v3M17 40h3M40 40h3M30 40v-9M30 40l7 4" stroke="#12233A" strokeWidth="1.800" strokeLinecap="round" />
      <Head x={5} y={11} text="Meridian" size={5.400} fill="#F7F3E8" />
    </>
  ),
  repair: (
    <>
      <Head x={5} y={13} text="Mend it" size={9} />
      <Lines x={5} y={20} w={23} n={16} />
      <path d="M32 18h23v36H32z" fill="#DCE6EC" />
      <path d="M38 24h11v22a5 5 0 0 1-11 0Z" fill="#5C7C93" />
      <path d="M40 34l7 6M47 34l-7 6" stroke="#E4572E" strokeWidth="2" strokeLinecap="round" />
      <Lines x={32} y={60} w={23} n={4} />
    </>
  ),
  candle: (
    <>
      <path d="M0 0h60v80H0z" fill="#5B2A3C" />
      <circle cx="30" cy="27" r="16" fill="#8A4152" />
      <path d="M30 16c6 7 5 13 0 14-5-1-6-7 0-14Z" fill="#FFC44D" />
      <path d="M20 36h20v30H20z" fill="#F7E9DA" />
      <path d="M30 30v6" stroke="#1D1D1F" strokeWidth="1.400" />
      <Head x={5} y={76} text="Kiln &amp; Ember" size={5.400} fill="#F7E9DA" />
    </>
  ),
  boots: (
    <>
      <path d="M0 0h60v80H0z" fill="#D7DDC8" />
      <path d="M14 22h18v26c8 2 16 4 16 14H14Z" fill="#8C4B22" />
      <path d="M12 62h38v5H12z" fill="#2B1A10" />
      <path d="M24 28h8M24 34h8M24 40h8" stroke="#F7C548" strokeWidth="1.800" />
      <Head x={5} y={13} text="Northbank" size={6.600} fill="#3E2412" />
    </>
  ),
  loom1: (
    <>
      <path d="M0 0h60v80H0z" fill="#DCD3C0" />
      <Loom y={14} />
      <path d="M0 68h60v12H0z" fill="#A98F6D" />
    </>
  ),
  loom2: (
    <>
      <path d="M0 0h60v80H0z" fill="#2F6FDB" />
      <Head x={6} y={24} text="The last" size={10} fill="#FFFFFF" />
      <Head x={6} y={35} text="loom in" size={10} fill="#FFFFFF" />
      <Head x={6} y={46} text="Harris" size={10} fill="#FFFFFF" />
      <path d="M6 56h34M6 60h28" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.500" />
    </>
  ),
  sheep: (
    <>
      <path d="M0 0h60v80H0z" fill="#A9CBE0" />
      <path d="M0 44c16-12 40-12 60-2v38H0Z" fill="#6FA065" />
      <g fill="#FBF7EE">
        <circle cx="24" cy="50" r="8" />
        <circle cx="32" cy="46" r="8" />
        <circle cx="38" cy="52" r="8" />
        <circle cx="30" cy="54" r="8" />
      </g>
      <ellipse cx="17" cy="50" rx="4" ry="5" fill="#2A2523" />
      <path d="M25 60v7M36 60v7" stroke="#2A2523" strokeWidth="2.200" />
    </>
  ),
  hands: (
    <>
      <path d="M0 0h60v36H0z" fill="#E8B9A0" />
      <path d="M8 36c4-16 12-22 22-18l22 10-4 8Z" fill="#B87A55" />
      <path d="M22 26h34M22 29h34" stroke="#2F6FDB" strokeWidth="1.400" />
      <Lines x={5} y={43} w={23} n={11} />
      <Lines x={32} y={43} w={23} n={11} />
    </>
  ),
  quote: (
    <>
      <path d="M0 0h60v80H0z" fill="#F4EFE6" />
      <Head x={6} y={22} text="“" size={22} fill="#2F6FDB" />
      <Head x={6} y={32} text="It has been" size={8} />
      <Head x={6} y={42} text="singing the" size={8} />
      <Head x={6} y={52} text="same song" size={8} />
      <Head x={6} y={62} text="since 1912." size={8} />
    </>
  ),
  cloth: (
    <>
      <path d="M0 0h60v80H0z" fill="#25406B" />
      <path d="M8 0v80M22 0v80M36 0v80M50 0v80" stroke="#4C78C8" strokeWidth="6" opacity="0.7" />
      <path d="M0 10h60M0 26h60M0 42h60M0 58h60M0 74h60" stroke="#F2B632" strokeWidth="3" opacity="0.75" />
    </>
  ),
  joint1: (
    <>
      <path d="M0 0h60v80H0z" fill="#F2E3C9" />
      <g transform="translate(8 22) scale(2.2)">
        <Joint x={0} y={0} />
      </g>
      <Head x={6} y={14} text="Nine ways" size={8} fill="#6E4427" />
    </>
  ),
  joint2: (
    <>
      <Head x={5} y={13} text="to cut a joint" size={7} fill="#6E4427" />
      <Lines x={5} y={21} w={23} n={17} />
      <Lines x={32} y={21} w={23} n={17} />
    </>
  ),
  joint3: (
    <>
      <Joint x={8} y={8} />
      <Joint x={33} y={8} turn={90} />
      <Joint x={8} y={34} turn={45} />
      <Joint x={33} y={34} turn={135} />
      <Joint x={8} y={58} turn={180} />
      <Lines x={33} y={60} w={21} n={4} />
    </>
  ),
  saw: (
    <>
      <path d="M0 0h60v42H0z" fill="#C9D3DA" />
      <path d="M6 12h34l12 6v6H6Z" fill="#6B7780" />
      <path d="M6 24l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4Z" fill="#6B7780" />
      <path d="M46 10h10v20H46z" fill="#A9652F" />
      <Lines x={5} y={49} w={23} n={9} />
      <Lines x={32} y={49} w={23} n={9} />
    </>
  ),
  door1: (
    <>
      <path d="M0 0h60v80H0z" fill="#F0D9C4" />
      <Door x={14} y={12} w={32} h={58} fill="#2B9A66" />
      <path d="M0 70h60v10H0z" fill="#B98F70" />
    </>
  ),
  door2: (
    <>
      <path d="M0 0h60v80H0z" fill="#2B9A66" />
      <Head x={6} y={28} text="She" size={11} fill="#FFFFFF" />
      <Head x={6} y={40} text="paints" size={11} fill="#FFFFFF" />
      <Head x={6} y={52} text="doors" size={11} fill="#FFFFFF" />
      <path d="M6 62h36" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.500" />
    </>
  ),
  doors3: (
    <>
      <path d="M0 0h60v80H0z" fill="#EFE8DA" />
      <Door x={5} y={8} w={15} h={28} fill="#E4572E" />
      <Door x={23} y={8} w={15} h={28} fill="#F2B632" />
      <Door x={41} y={8} w={15} h={28} fill="#2F6FDB" />
      <Door x={5} y={44} w={15} h={28} fill="#8A56C9" />
      <Door x={23} y={44} w={15} h={28} fill="#1D1D1F" />
      <Door x={41} y={44} w={15} h={28} fill="#D98CA6" />
    </>
  ),
  text: (
    <>
      <Lines x={5} y={9} w={14} n={21} />
      <Lines x={23} y={9} w={14} n={21} />
      <Lines x={41} y={9} w={14} n={21} />
    </>
  ),
  paint: (
    <>
      <Lines x={5} y={9} w={23} n={21} />
      <path d="M32 6h23v44H32z" fill="#F7C548" />
      <path d="M38 26h11v16H38z" fill="#9AA5AD" />
      <path d="M38 26h11v5c-3 4-3-2-6 2-2 3-3-3-5-1Z" fill="#E4572E" />
      <path d="M38 26c1-9 10-9 11 0" stroke="#59636B" strokeWidth="1.300" fill="none" />
      <Lines x={32} y={56} w={23} n={6} />
    </>
  ),
  whisky: (
    <>
      <path d="M0 0h60v80H0z" fill="#2B1A12" />
      <circle cx="30" cy="44" r="24" fill="#5A3215" />
      <path d="M25 14h10v14c6 3 8 7 8 14v26H17V42c0-7 2-11 8-14Z" fill="#D9822B" />
      <path d="M25 10h10v8H25z" fill="#E9D9B8" />
      <path d="M19 44h22v14H19z" fill="#F4EAD3" />
      <Head x={20.500} y={53} text="Bram" size={6.300} fill="#5A3215" />
    </>
  ),
  dry: (
    <>
      <Head x={5} y={14} text="A month" size={9} />
      <Head x={5} y={24} text="off the drink" size={7.400} fill="#2B9A66" />
      <Lines x={5} y={32} w={23} n={14} />
      <path d="M32 30h23v44H32z" fill="#D5ECDD" />
      <path d="M38 42h11l-2 22h-7Z" fill="#9FD0E6" />
      <path d="M44 34v14" stroke="#2B9A66" strokeWidth="1.800" />
    </>
  ),
  bread1: (
    <>
      <path d="M0 0h60v80H0z" fill="#8A5A33" />
      <path d="M8 56c-6-24 8-36 23-36s28 12 21 36c-8 8-36 8-44 0Z" fill="#E2A457" />
      <path d="M20 26l8 14M30 23l8 14M40 26l6 12" stroke="#F6DDB0" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  bread2: (
    <>
      <path d="M0 0h60v80H0z" fill="#F6E7CC" />
      <Head x={6} y={24} text="Bread" size={12} fill="#8A5A33" />
      <Head x={6} y={36} text="for forty" size={10} fill="#8A5A33" />
      <Lines x={6} y={46} w={44} n={8} />
    </>
  ),
  dough: (
    <>
      <path d="M5 7h50v34H5z" fill="#CFE0D2" />
      <path d="M14 24h32c0 10-6 14-16 14s-16-4-16-14Z" fill="#2B9A66" />
      <path d="M16 24c0-10 28-10 28 0Z" fill="#F6E7CC" />
      <path d="M12 24h36" stroke="#1F7A50" strokeWidth="2.200" strokeLinecap="round" />
      <Lines x={5} y={48} w={16} n={9} />
      <Lines x={26} y={48} w={29} n={9} />
    </>
  ),
  recipe: (
    <>
      <path d="M5 7h50v24H5z" fill="#F2D3B3" />
      <circle cx="30" cy="19" r="9" fill="#FFFFFF" />
      <circle cx="30" cy="19" r="6.500" fill="#E4572E" />
      <path d="M27 18c2-3 4-3 6 0" stroke="#2B9A66" strokeWidth="1.600" fill="none" />
      <Lines x={5} y={39} w={16} n={11} />
      <Lines x={26} y={39} w={29} n={11} />
    </>
  ),
  cheese: (
    <>
      <path d="M0 0h60v80H0z" fill="#8FC3D9" />
      <path d="M8 52 46 28c6 2 8 8 8 14v16H8Z" fill="#F7C548" />
      <path d="M8 52h46v6H8z" fill="#E0A526" />
      <circle cx="28" cy="49" r="3.500" fill="#E0A526" />
      <circle cx="42" cy="42" r="4.500" fill="#E0A526" />
      <Head x={5} y={14} text="Holm Dairy" size={6.600} fill="#12384A" />
    </>
  ),
  letters: (
    <>
      <Head x={5} y={13} text="You wrote" size={8} />
      <path d="M5 19h24v16H5z" fill="#E7DDF5" />
      <path d="M5 19l12 9 12-9" stroke="#8A56C9" strokeWidth="1.500" fill="none" />
      <Lines x={33} y={21} w={22} n={16} />
      <Lines x={5} y={42} w={23} n={10} />
    </>
  ),
  crossword: (
    <>
      <Head x={5} y={12} text="Crossword" size={7} />
      <path d="M6 17h48v35H6z" fill="#1D1D1F" />
      {Array.from({length: 35}, (_, i) => (
        <rect key={i} x={6.800 + (i % 7) * 6.800} y={17.800 + Math.floor(i / 7) * 6.800} width="6" height="6" fill={[4, 9, 10, 18, 24, 25, 30].includes(i) ? '#1D1D1F' : '#FFFFFF'} />
      ))}
      <Lines x={5} y={58} w={23} n={5} />
      <Lines x={32} y={58} w={23} n={5} />
    </>
  ),
  small: (
    <>
      <Head x={5} y={11} text="Small ads" size={6} />
      {Array.from({length: 9}, (_, i) => (
        <g key={i} transform={\`translate(\${5 + (i % 3) * 17} \${16 + Math.floor(i / 3) * 20})\`}>
          <rect width="16" height="18.500" fill={i % 4 === 1 ? '#E7DDF5' : '#F4EFE6'} />
          <Lines x={2} y={5} w={12} n={4} />
        </g>
      ))}
    </>
  ),
  bank: (
    <>
      <path d="M0 0h60v80H0z" fill="#0F6B5C" />
      <path d="M12 58V40h8v18zM26 58V30h8v28zM40 58V18h8v40z" fill="#A8E0C4" />
      <path d="M8 58h44" stroke="#FFFFFF" strokeWidth="2" />
      <Head x={5} y={73} text="Tideway Bank" size={6.200} fill="#FFFFFF" />
    </>
  ),
  scent: (
    <>
      <path d="M0 0h60v80H0z" fill="#EBC6D2" />
      <path d="M18 34h24l4 34H14Z" fill="#C8527B" />
      <path d="M25 22h10v12H25z" fill="#F4E9D8" />
      <path d="M20 44l20 18" stroke="#F3A9C0" strokeWidth="3" />
      <Head x={5} y={13} text="Aster" size={9} fill="#7C2444" />
    </>
  ),
};

// ============= FIXTURES =============

type Section = 'front' | 'features' | 'table' | 'back' | 'ad';

const SECTIONS: Record<Section, {name: string; color: string}> = {
  front: {name: 'Front', color: 'var(--front)'},
  features: {name: 'Features', color: 'var(--features)'},
  table: {name: 'Food', color: 'var(--food)'},
  back: {name: 'Back', color: 'var(--back)'},
  ad: {name: 'Adverts', color: 'var(--ad)'},
};
const SECTION_ORDER: Section[] = ['front', 'features', 'table', 'back', 'ad'];

interface Page {
  id: string;
  title: string;
  section: Section;
  art: keyof typeof ART;
  /** Which story this is part of, and which page of it. */
  story?: string;
  part?: number;
  paidRight?: boolean;
}

const story = (key: string, title: string, section: Section, art: string[]): Page[] => art.map((name, i) => ({id: \`\${key}-\${i + 1}\`, title, section, art: name, story: key, part: i + 1}));
const single = (id: string, title: string, section: Section, art: string = id): Page => ({id, title, section, art});

const ISSUE: Page[] = [
  single('cover', 'Cover', 'front'),
  ...story('car', 'Halcyon Motors', 'ad', ['car1', 'car2']),
  single('contents', 'Inside this issue', 'front'),
  single('plane', 'Arcadia Airlines', 'ad'),
  single('editor', 'Letter from the editor', 'front'),
  single('makers', 'Who made this', 'front'),
  ...story('things', 'Things we like', 'front', ['things1', 'things2']),
  single('buttons', 'A shop for buttons', 'front'),
  single('glasses', 'Solstice Eyewear', 'ad'),
  {...single('watch', 'Meridian Watches', 'ad'), paidRight: true},
  single('repair', 'Mend it', 'front'),
  single('candle', 'Kiln & Ember', 'ad'),
  single('boots', 'Northbank Boots', 'ad'),
  ...story('loom', 'The last loom in Harris', 'features', ['loom1', 'loom2', 'sheep', 'hands', 'text', 'quote', 'cloth', 'text']),
  ...story('joint', 'Nine ways to cut a joint', 'features', ['joint1', 'joint2', 'joint3', 'saw', 'text', 'joint3']),
  ...story('door', 'She paints doors', 'features', ['door1', 'door2', 'doors3', 'paint', 'text', 'doors3']),
  single('whisky', 'Bram Whisky', 'ad'),
  single('dry', 'A month off the drink', 'table'),
  ...story('bread', 'Bread for forty', 'table', ['bread1', 'bread2', 'dough', 'text']),
  single('recipe', 'Tomato soup, slowly', 'table'),
  single('cheese', 'Holm Dairy', 'ad'),
  single('letters', 'You wrote', 'back'),
  single('crossword', 'Crossword', 'back'),
  single('small', 'Small ads', 'back'),
  single('bank', 'Tideway Bank', 'ad'),
  single('scent', 'Aster', 'ad'),
];

const LAST = ISSUE.length - 1;
/** The cover alone, 23 facing pairs, the back alone. Page numbers are one more than these. */
const PAIRS: (number | null)[][] = [[null, 0], ...Array.from({length: 23}, (_, i) => [i * 2 + 1, i * 2 + 2]), [LAST, null]];
const isFixed = (pair: number) => pair === 0 || pair === PAIRS.length - 1;
const isRight = (at: number) => at % 2 === 0;
const facing = (at: number) => (isRight(at) ? at - 1 : at + 1);
const pairOf = (at: number) => Math.floor((at + 1) / 2);

// ============= RULES =============

interface Trouble {
  id: string;
  text: string;
  at: number[];
}

function troublesIn(pages: Page[]): Trouble[] {
  const found: Trouble[] = [];
  const no = (at: number) => at + 1;
  pages.forEach((page, at) => {
    if (page.paidRight && !isRight(at)) found.push({id: \`right-\${page.id}\`, text: \`\${page.title} paid for a right-hand page. \${no(at)} is a left.\`, at: [at]});
    const other = pages[facing(at)];
    if (!isRight(at) && other && page.section === 'ad' && other.section === 'ad' && !(page.story && page.story === other.story)) found.push({id: \`ads-\${page.id}-\${other.id}\`, text: \`Two adverts face each other on \${no(at)} and \${no(at + 1)}.\`, at: [at, at + 1]});
    if (page.id === 'whisky' && other?.id === 'dry') found.push({id: 'whisky', text: \`Bram Whisky faces “\${other.title}”.\`, at: [at, facing(at)]});
    if (page.id === 'car-1' && pages[at + 1]?.id !== 'car-2') found.push({id: 'car', text: 'Halcyon Motors bought two pages that face each other.', at: [at, pages.findIndex(({id}) => id === 'car-2')]});
    else if (page.id === 'car-1' && isRight(at)) found.push({id: 'car', text: 'The Halcyon car is cut in half by a page turn.', at: [at, at + 1]});
  });
  for (const key of new Set(pages.flatMap(page => (page.story && page.section !== 'ad' ? [page.story] : [])))) {
    const spots = pages.flatMap((page, at) => (page.story === key ? [{at, part: page.part ?? 0}] : []));
    const wrong = spots.findIndex(({part}, i) => part !== i + 1);
    const gap = spots.findIndex(({at}, i) => i > 0 && at !== spots[i - 1].at + 1);
    const {title} = pages[spots[0].at];
    if (wrong >= 0) found.push({id: \`order-\${key}\`, text: \`“\${title}” is out of order at \${no(spots[wrong].at)}.\`, at: [spots[wrong].at]});
    else if (gap >= 0) found.push({id: \`gap-\${key}\`, text: \`“\${title}” breaks off at \${no(spots[gap - 1].at)} and picks up at \${no(spots[gap].at)}.\`, at: [spots[gap].at]});
  }
  return found;
}

const swapPages = (pages: Page[], a: number, b: number) => pages.map((page, at) => (at === a ? pages[b] : at === b ? pages[a] : page));
const swapPairs = (pages: Page[], a: number, b: number) => {
  const [a1, a2] = PAIRS[a] as number[];
  const [b1, b2] = PAIRS[b] as number[];
  return swapPages(swapPages(pages, a1, b1), a2, b2);
};

/** The nearest single swap that ends this trouble without starting another. */
function cureFor(pages: Page[], trouble: Trouble): [number, number] | null {
  const before = troublesIn(pages).length;
  let best: [number, number] | null = null;
  for (const a of trouble.at) {
    for (let b = 1; b < LAST; b++) {
      if (a === b || (best && Math.abs(a - b) >= Math.abs(best[0] - best[1]))) continue;
      const after = troublesIn(swapPages(pages, a, b));
      if (after.length < before && !after.some(({id}) => id === trouble.id)) best = [a, b];
    }
  }
  return best;
}

// ============= PIECES =============

function Sheet({page, at, isDim, isTrouble}: {page: Page; at: number; isDim?: boolean; isTrouble?: boolean}) {
  return (
    <span {...stylex.props(s.sheet, isRight(at) ? s.sheetRight : s.sheetLeft, isDim && s.sheetDim)}>
      <svg viewBox="0 0 60 80" {...stylex.props(s.art)} aria-hidden>
        <path d="M0 0h60v80H0z" fill="#FFFFFF" />
        {ART[page.art]}
        <path d={isRight(at) ? 'M0 0h5v80H0z' : 'M55 0h5v80h-5z'} fill={isRight(at) ? 'url(#flatplan-fold-right)' : 'url(#flatplan-fold-left)'} />
      </svg>
      {isTrouble && <span {...stylex.props(s.ring)} />}
    </span>
  );
}

// ============= PAGE =============

interface Drag {
  from: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  over: number | null;
  isMoving: boolean;
}

export default function MagazineFlatplanBoard() {
  const [pages, setPages] = useState(ISSUE);
  const [past, setPast] = useState<Page[][]>([]);
  const [chosen, setChosen] = useState(6);
  const [grain, setGrain] = useState<'pairs' | 'pages'>('pairs');
  const [lit, setLit] = useState<Section | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [said, setSaid] = useState('');
  const [isPrinted, setIsPrinted] = useState(false);
  const wasDragged = useRef(false);

  const troubles = useMemo(() => troublesIn(pages), [pages]);
  const cures = useMemo(() => troubles.map(trouble => cureFor(pages, trouble)), [pages, troubles]);
  const inTrouble = useMemo(() => new Set(troubles.flatMap(({at}) => at)), [troubles]);
  const ads = pages.filter(({section}) => section === 'ad').length;

  const commit = (next: Page[], words: string) => {
    setPast(list => [...list.slice(-60), pages]);
    setPages(next);
    setSaid(words);
    setIsPrinted(false);
  };
  const swapTwoPairs = (a: number, b: number) => {
    if (a === b || isFixed(a) || isFixed(b)) return;
    commit(swapPairs(pages, a, b), \`Swapped pages \${a * 2} and \${a * 2 + 1} with \${b * 2} and \${b * 2 + 1}\`);
    setChosen(b);
  };
  const swapTwoPages = (a: number, b: number) => {
    if (a === b || [a, b].some(at => at === 0 || at === LAST)) return;
    commit(swapPages(pages, a, b), \`Swapped pages \${a + 1} and \${b + 1}\`);
    setChosen(pairOf(b));
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setPages(last);
    setPast(past.slice(0, -1));
    setSaid('Taken back');
    setIsPrinted(false);
  };

  const press = (pair: number) => {
    if (wasDragged.current) return;
    if (isPicking) {
      swapTwoPairs(chosen, pair);
      setIsPicking(false);
    } else setChosen(pair);
  };

  /** What is under the pointer: a pair or a page, depending on what is being moved. */
  const placeAt = (x: number, y: number): number | null => {
    const key = grain === 'pairs' ? 'pair' : 'page';
    const value = document
      .elementsFromPoint(x, y)
      .map(node => node.closest<HTMLElement>(\`[data-\${key}]\`)?.dataset[key])
      .find(found => found !== undefined && Number(found) !== drag?.from);
    if (value === undefined) return null;
    const at = Number(value);
    const isLocked = grain === 'pairs' ? isFixed(at) : at === 0 || at === LAST;
    return isLocked ? null : at;
  };

  const onDown = (event: PointerEvent<HTMLElement>, from: number) => {
    wasDragged.current = false;
    const isLocked = grain === 'pairs' ? isFixed(from) : from === 0 || from === LAST;
    if (isLocked || event.button !== 0 || event.pointerType === 'touch' || isPicking) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({from, x: event.clientX, y: event.clientY, dx: 0, dy: 0, over: null, isMoving: false});
  };
  const onMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const isMoving = drag.isMoving || Math.hypot(dx, dy) > 5;
    if (isMoving) wasDragged.current = true;
    setDrag({...drag, dx, dy, isMoving, over: isMoving ? placeAt(event.clientX, event.clientY) : null});
  };
  const onUp = () => {
    if (drag?.isMoving && drag.over !== null) (grain === 'pairs' ? swapTwoPairs : swapTwoPages)(drag.from, drag.over);
    setDrag(null);
  };

  const onKey = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
      event.preventDefault();
      undo();
    }
    if (event.key === 'Escape') setIsPicking(false);
  };

  const [left, right] = PAIRS[chosen];
  const chosenPages = [left, right].filter((at): at is number => at !== null);
  const isPairFixed = isFixed(chosen);
  const heading = [...new Set(chosenPages.map(at => pages[at].title))];

  const lift = (from: number): CSSProperties | undefined => (drag?.isMoving && drag.from === from ? {transform: \`translate(\${drag.dx}px, \${drag.dy}px) rotate(-2deg)\`} : undefined);

  return (
    <div {...stylex.props(s.page)} style={brandVars} onKeyDown={onKey}>
      <svg width="0" height="0" {...stylex.props(s.defs)} aria-hidden>
        <linearGradient id="flatplan-fold-left">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="flatplan-fold-right">
          <stop offset="0" stopColor="#000" stopOpacity="0.16" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </svg>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <h1 {...stylex.props(s.h1)}>
                Ottavo <span {...stylex.props(s.issue)}>214</span>
              </h1>
              <div {...stylex.props(s.legend)} role="group" aria-label="Show only">
                {SECTION_ORDER.map(key => (
                  <button key={key} type="button" aria-pressed={lit === key} onClick={() => setLit(lit === key ? null : key)} {...stylex.props(s.legendItem, lit === key && s.legendOn, lit !== null && lit !== key && s.legendOff)}>
                    <span {...stylex.props(s.swatch, s.paint(SECTIONS[key].color))} />
                    {SECTIONS[key].name}
                    <span {...stylex.props(s.count)}>{pages.filter(({section}) => section === key).length}</span>
                  </button>
                ))}
              </div>
              <div {...stylex.props(s.actions)}>
                <span {...stylex.props(s.grain)}>
                  <SegmentedControl
                    label="Move"
                    value={grain}
                    onChange={value => setGrain(value as 'pairs' | 'pages')}
                    size="sm">
                    <SegmentedControlItem value="pairs" label="Move pairs" />
                    <SegmentedControlItem value="pages" label="Single pages" />
                  </SegmentedControl>
                </span>
                <IconButton label="Undo" tooltip="Undo" variant="ghost" icon={<Icon icon={Undo2Icon} size="sm" />} isDisabled={past.length === 0} onClick={undo} />
                <Button label={isPrinted ? 'Sent' : 'Send to print'} variant="primary" isDisabled={troubles.length > 0 || isPrinted} icon={isPrinted ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} onClick={() => setIsPrinted(true)} />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <main {...stylex.props(s.table)}>
              <section {...stylex.props(s.fix)} aria-label="To fix">
                <h2 {...stylex.props(s.h2)}>{troubles.length === 0 ? (isPrinted ? 'At the printer' : 'Ready to print') : \`\${troubles.length} \${troubles.length === 1 ? 'thing' : 'things'} to fix\`}</h2>
                {troubles.length === 0 && (
                  <p {...stylex.props(s.fixText)}>
                    {pages.length} pages, {ads} of them adverts. {isPrinted ? 'Go home.' : 'Nothing is in the wrong place.'}
                  </p>
                )}
                <ul {...stylex.props(s.fixes)}>
                  {troubles.map((trouble, i) => {
                    const cure = cures[i];
                    return (
                      <li key={trouble.id} {...stylex.props(s.fixItem)}>
                        <button type="button" onClick={() => setChosen(pairOf(trouble.at[0]))} {...stylex.props(s.fixText, s.fixButton)}>
                          {trouble.text}
                        </button>
                        {cure && (
                          <span {...stylex.props(s.whole)}>
                            <Button label={\`Swap \${Math.min(...cure) + 1} and \${Math.max(...cure) + 1}\`} variant="secondary" size="sm" onClick={() => swapTwoPages(cure[0], cure[1])} />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>

              <div {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.board, isPicking && s.boardPicking)} role="group" aria-label="All pages">
                  {PAIRS.map((pair, index) => {
                    const isLifted = grain === 'pairs' && drag?.isMoving === true && drag.from === index;
                    const isOver = grain === 'pairs' && drag?.over === index;
                    const names = pair.filter((at): at is number => at !== null);
                    return (
                      <div
                        key={index}
                        data-pair={index}
                        style={grain === 'pairs' ? lift(index) : undefined}
                        onPointerDown={grain === 'pairs' ? event => onDown(event, index) : undefined}
                        onPointerMove={grain === 'pairs' ? onMove : undefined}
                        onPointerUp={grain === 'pairs' ? onUp : undefined}
                        onPointerCancel={() => setDrag(null)}
                        {...stylex.props(s.pair, isFixed(index) && s.pairFixed, chosen === index && s.pairChosen, isPicking && isFixed(index) && s.pairLocked, isOver && s.over, isLifted && s.lifted)}>
                        <button type="button" aria-pressed={chosen === index} aria-label={names.map(at => \`Page \${at + 1}, \${pages[at].title}\${inTrouble.has(at) ? ', needs fixing' : ''}\`).join('. ')} onClick={() => press(index)} {...stylex.props(s.hit)} />
                        {pair.map((at, side) =>
                          at === null ? (
                            <span key={side} {...stylex.props(s.slot)} />
                          ) : (
                            <span
                              key={side}
                              data-page={at}
                              style={grain === 'pages' ? lift(at) : undefined}
                              onPointerDown={grain === 'pages' ? event => onDown(event, at) : undefined}
                              onPointerMove={grain === 'pages' ? onMove : undefined}
                              onPointerUp={grain === 'pages' ? onUp : undefined}
                              onClick={() => press(index)}
                              {...stylex.props(s.slot, grain === 'pages' && drag?.isMoving === true && drag.from === at && s.lifted, grain === 'pages' && drag?.over === at && s.over)}>
                              <Sheet page={pages[at]} at={at} isDim={lit !== null && pages[at].section !== lit} isTrouble={inTrouble.has(at)} />
                              <span {...stylex.props(s.bar, s.paint(SECTIONS[pages[at].section].color), lit !== null && pages[at].section !== lit && s.sheetDim)} />
                              <span {...stylex.props(s.folio, isRight(at) && s.folioRight, inTrouble.has(at) && s.folioTrouble)}>{at + 1}</span>
                            </span>
                          ),
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <section {...stylex.props(s.chosen)} aria-label="Chosen pages">
                <div {...stylex.props(s.big)}>
                  {[left, right].map((at, side) =>
                    at === null ? <span key={side} {...stylex.props(s.bigSlot)} /> : <span key={side} {...stylex.props(s.bigSlot)}>{<Sheet page={pages[at]} at={at} isTrouble={inTrouble.has(at)} />}</span>,
                  )}
                </div>
                <div {...stylex.props(s.about)}>
                  <p {...stylex.props(s.numbers)}>{chosenPages.map(at => at + 1).join(' and ')}</p>
                  <h2 {...stylex.props(s.h2, s.chosenName)}>{heading.join(', ')}</h2>
                </div>
                {isPicking ? (
                  <div {...stylex.props(s.moves)}>
                    <p {...stylex.props(s.fixText)}>Now press the pair to swap it with.</p>
                    <Button label="Cancel" variant="ghost" onClick={() => setIsPicking(false)} />
                  </div>
                ) : isPairFixed ? (
                  <p {...stylex.props(s.fixText)}>The covers stay where they are.</p>
                ) : (
                  <div {...stylex.props(s.moves)}>
                    <IconButton label="Earlier" tooltip="Earlier" variant="secondary" icon={<Icon icon={ArrowLeftIcon} size="sm" />} isDisabled={isFixed(chosen - 1)} onClick={() => swapTwoPairs(chosen, chosen - 1)} />
                    <IconButton label="Later" tooltip="Later" variant="secondary" icon={<Icon icon={ArrowRightIcon} size="sm" />} isDisabled={isFixed(chosen + 1)} onClick={() => swapTwoPairs(chosen, chosen + 1)} />
                    <IconButton label="Swap left and right" tooltip="Swap left and right" variant="secondary" icon={<Icon icon={ArrowLeftRightIcon} size="sm" />} onClick={() => swapTwoPages(chosenPages[0], chosenPages[1])} />
                    <Button label="Swap with…" variant="secondary" onClick={() => setIsPicking(true)} />
                  </div>
                )}
              </section>
              <p {...stylex.props(s.hidden)} aria-live="polite">
                {said}
              </p>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1080px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Hoefler Text", "Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", Charter, Georgia, serif';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--table': 'light-dark(#E3DED4, #161518)',
  '--card': 'light-dark(#FFFFFF, #232226)',
  '--ink': 'light-dark(#1D1D1F, #F4F1EA)',
  '--soft': 'light-dark(#5F5B54, #ABA69C)',
  '--lit': 'light-dark(#D3CDC0, #2F2D33)',
  '--front': 'light-dark(#E4572E, #FF7B54)',
  '--features': 'light-dark(#2F6FDB, #6A9BF5)',
  '--food': 'light-dark(#2B9A66, #4CC38A)',
  '--back': 'light-dark(#8A56C9, #B188E8)',
  '--ad': 'light-dark(#1D1D1F, #F4F1EA)',
  '--wrong': 'light-dark(#D4183D, #FF4D6A)',
  '--wrong-text': 'light-dark(#B0102F, #FF8FA1)',
  '--color-background-surface': 'light-dark(#E3DED4, #161518)',
  '--color-accent': 'light-dark(#1D1D1F, #F4F1EA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D1D1F)',
  '--color-neutral': 'light-dark(#D3CDC0, #35333A)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--table)', color: 'var(--ink)', fontFamily: 'var(--font-family-body)'},
  defs: {position: 'absolute'},
  hidden: {position: 'absolute', width: 1, height: 1, margin: 0, overflow: 'hidden', clipPath: 'inset(50%)'},
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: {default: 'nowrap', [STACK]: 'wrap'},
    columnGap: 20,
    rowGap: 6,
    minHeight: 60,
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 12},
    paddingBlock: {default: 0, [STACK]: 10},
    backgroundColor: 'var(--table)',
  },
  h1: {margin: 0, fontFamily: SERIF, fontSize: {default: 32, [PHONE]: 26}, lineHeight: '36px', fontWeight: 400, letterSpacing: '-0.025em', color: 'var(--ink)', whiteSpace: 'nowrap'},
  issue: {fontSize: '0.7em', color: 'var(--soft)', letterSpacing: 0},
  legend: {display: 'flex', gap: {default: 4, [PHONE]: 0}, order: {default: 0, [STACK]: 3}, flexBasis: {default: 'auto', [STACK]: '100%'}, justifyContent: {default: 'center', [PHONE]: 'space-between'}, minWidth: 0},
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: {default: 7, [PHONE]: 5},
    height: 34,
    paddingInline: {default: 12, [PHONE]: 5},
    borderWidth: 0,
    borderRadius: 17,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--lit)'}},
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: {default: 15, [PHONE]: 14},
    lineHeight: '20px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--ink)'},
  },
  legendOn: {backgroundColor: 'var(--card)'},
  legendOff: {opacity: 0.5},
  swatch: {width: 12, height: 12, borderRadius: 3, flexShrink: 0},
  paint: (color: string) => ({backgroundColor: color}),
  count: {display: {default: 'inline', [PHONE]: 'none'}, color: 'var(--soft)', fontWeight: 400, fontVariantNumeric: 'tabular-nums'},
  actions: {display: 'flex', alignItems: 'center', gap: 8},
  grain: {display: {default: 'inline-flex', [PHONE]: 'none'}},

  table: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 348px', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'auto minmax(0, 1fr)', [STACK]: 'none'},
    gridTemplateAreas: {default: '"board chosen" "board fix"', [STACK]: '"fix" "board" "chosen"'},
    columnGap: 28,
    height: '100%',
    boxSizing: 'border-box',
    overflowY: {default: 'hidden', [STACK]: 'auto'},
    paddingInline: {default: 28, [PHONE]: 12},
    backgroundColor: 'var(--table)',
  },

  // ---- board ----
  scroll: {gridArea: 'board', minHeight: 0, overflowY: {default: 'auto', [STACK]: 'visible'}, overflowX: {default: 'hidden', [STACK]: 'visible'}, marginInline: {default: -10, [STACK]: 0}},
  board: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [STACK]: 'repeat(auto-fill, minmax(168px, 1fr))'},
    columnGap: {default: 12, [PHONE]: 8},
    rowGap: {default: 4, [PHONE]: 8},
    paddingInline: {default: 10, [STACK]: 0},
    paddingBlockStart: {default: 4, [STACK]: 8},
    paddingBlockEnd: 20,
  },
  boardPicking: {cursor: 'crosshair'},
  pair: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    padding: {default: '8px 8px 3px', [PHONE]: 5},
    borderRadius: 12,
    cursor: 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--lit)'}},
  },
  pairFixed: {cursor: 'pointer'},
  pairChosen: {backgroundColor: {default: 'var(--card)', ':hover': 'var(--card)'}, boxShadow: '0 1px 2px rgba(20, 15, 5, 0.12), 0 4px 14px rgba(20, 15, 5, 0.1)'},
  pairLocked: {opacity: 0.35},
  hit: {position: 'absolute', inset: 0, padding: 0, borderWidth: 0, borderRadius: 12, backgroundColor: 'transparent', cursor: 'inherit', outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'}},
  over: {backgroundColor: {default: 'var(--features)', ':hover': 'var(--features)'}, borderRadius: 12},
  lifted: {zIndex: 5, pointerEvents: 'none', filter: 'drop-shadow(0 14px 18px rgba(20, 15, 5, 0.4))', cursor: 'grabbing', backgroundColor: {default: 'transparent', ':hover': 'transparent'}, boxShadow: 'none'},
  slot: {position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0, pointerEvents: 'auto'},
  sheet: {position: 'relative', display: 'block', width: '100%', aspectRatio: '3 / 4', overflow: 'hidden', transitionProperty: 'opacity', transitionDuration: {default: '160ms', [REDUCED]: '0ms'}},
  sheetLeft: {borderStartStartRadius: 3, borderEndStartRadius: 3, boxShadow: '-1px 2px 4px rgba(20, 15, 5, 0.22)'},
  sheetRight: {borderStartEndRadius: 3, borderEndEndRadius: 3, boxShadow: '1px 2px 4px rgba(20, 15, 5, 0.22)'},
  sheetDim: {opacity: 0.16},
  art: {display: 'block', width: '100%', height: '100%'},
  artHead: {fontFamily: SERIF, fontWeight: 700, letterSpacing: '-0.03em'},
  ring: {position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 4px var(--wrong)'},
  bar: {height: 6, marginBlockStart: 4, marginInline: 1, borderRadius: 2},
  folio: {fontSize: 14, lineHeight: '21px', color: 'var(--soft)', fontVariantNumeric: 'tabular-nums', paddingInline: 2},
  folioRight: {textAlign: 'end'},
  folioTrouble: {color: 'var(--wrong-text)', fontWeight: 750},

  // ---- side ----
  chosen: {
    gridArea: 'chosen',
    position: {default: 'static', [STACK]: 'sticky'},
    insetBlockEnd: 10,
    zIndex: 6,
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    rowGap: {default: 14, [PHONE]: 8},
    columnGap: 14,
    padding: {default: 20, [STACK]: 12},
    borderRadius: 22,
    backgroundColor: 'var(--card)',
    boxShadow: {default: 'none', [STACK]: '0 2px 6px rgba(20, 15, 5, 0.18), 0 12px 34px rgba(20, 15, 5, 0.28)'},
  },
  big: {display: {default: 'grid', [STACK]: 'none'}, gridTemplateColumns: '1fr 1fr'},
  bigSlot: {display: 'block', minWidth: 0},
  about: {minWidth: 0},
  numbers: {margin: 0, fontSize: 15, lineHeight: '20px', color: 'var(--soft)', fontVariantNumeric: 'tabular-nums'},
  h2: {margin: 0, fontSize: 21, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)', textWrap: 'balance'},
  chosenName: {fontSize: {default: 21, [STACK]: 17}, lineHeight: {default: '26px', [STACK]: '22px'}},
  moves: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6},
  fix: {gridArea: 'fix', minHeight: 0, overflowY: {default: 'auto', [STACK]: 'visible'}, paddingBlock: {default: 22, [STACK]: 8}, paddingInline: {default: 20, [STACK]: 4}},
  fixes: {listStyle: 'none', margin: 0, padding: 0},
  fixItem: {display: 'flex', flexDirection: {default: 'column', [STACK]: 'row'}, alignItems: {default: 'flex-start', [STACK]: 'center'}, justifyContent: 'space-between', gap: {default: 7, [STACK]: 12}, paddingBlock: 10, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--lit)'},
  fixText: {margin: 0, fontSize: 16, lineHeight: '22px', color: 'var(--ink)', textWrap: 'pretty'},
  whole: {flexShrink: 0},
  fixButton: {padding: 0, borderWidth: 0, backgroundColor: 'transparent', fontFamily: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: 4, textDecorationLine: {default: 'none', ':hover': {default: 'none', [HOVER]: 'underline'}}, textUnderlineOffset: 3, outline: {default: 'none', ':focus-visible': '2px solid var(--ink)'}, outlineOffset: 3},
});
`;export{e as default};