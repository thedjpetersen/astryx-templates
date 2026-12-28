var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live Auction Room: a seat in the saleroom, with a paddle.
 *
 * Frame: LayoutHeader (house name, the evening's five lots) | LayoutContent:
 * the room, then a bidding column. The room is a wall with the lot hung or
 * stood in front of you, its label beside it, and the backs of everyone's
 * heads. Whoever holds the highest bid has their paddle in the air.
 *
 * The auction runs. Every second the room moves: other bidders answer after a
 * fixed wait until the price passes what they can pay, a limit you set bids
 * for you, and when nobody answers the gavel ring drains through going once
 * and going twice to the hammer. Any bid fills the ring again. Lots still to
 * come can be looked at, and can be left a limit ahead of time.
 *
 * Responsive contract:
 * - >=1080px: room and bidding column side by side, both full height.
 * - <1080px: the room is a fixed-height stage above the bidding column.
 * - <=640px: lots shrink to pictures only, and the label goes under the stage.
 *
 * Fixture policy: five drawn lots, authored bidders, waits and limits. The
 * only clock is a one second tick. No randomness, no network assets.
 */

import {useEffect, useReducer, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MinusIcon, PlusIcon} from 'lucide-react';

// ============= FIXTURES =============

type Bidder = 'you' | 'p118' | 'p204' | 'p331' | 'p87';

const PADDLES: Record<Bidder, number> = {you: 412, p118: 118, p204: 204, p331: 331, p87: 87};

interface Lot {
  no: number;
  title: string;
  maker: string;
  made: string;
  size: string;
  story: string;
  estimate: [number, number];
  opens: number;
  /** What each of the others will go to. */
  limits: Partial<Record<Bidder, number>>;
  isHung: boolean;
  art: ReactNode;
}

const LOTS: Lot[] = [
  {
    no: 215,
    title: 'Jar with swallows',
    maker: 'Unknown potter, Delft',
    made: 'About 1690',
    size: 'Glazed earthenware, 41\xA0cm',
    story: 'The potter painted seven swallows. Six face left. Nobody has ever explained the seventh.',
    estimate: [3000, 5000],
    opens: 2400,
    limits: {},
    isHung: false,
    art: (
      <svg viewBox="0 0 300 380" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <path d="M112 34h76v26c0 16 6 24 24 36 38 26 60 62 60 112 0 66-32 122-66 150H94c-34-28-66-84-66-150 0-50 22-86 60-112 18-12 24-20 24-36Z" fill="#F4F6F5" />
        <path d="M188 34v26c0 16 6 24 24 36 38 26 60 62 60 112 0 66-32 122-66 150h-32c34-34 56-88 56-148 0-46-14-80-40-108-14-15-18-24-18-44V34Z" fill="#CBD8E2" />
        <path d="M106 26h88v14h-88z" fill="#24509B" />
        <path d="M88 96c40 12 84 12 124 0l8 7c-44 16-96 16-140 0ZM40 254c70 22 150 22 220 0l-5 14c-68 20-142 20-210 0ZM92 354h116l-4 10H96Z" fill="#24509B" />
        <g fill="none" stroke="#24509B" strokeWidth="5" strokeLinecap="round">
          <path d="M78 214c24-10 34-34 30-60M108 154c10 14 26 20 42 18M94 190c-14-2-24-12-26-26M228 214c-26-8-40-30-36-56M206 188c14 0 24-8 28-20" />
        </g>
        <g fill="#24509B">
          <path d="M120 206c22-20 40-22 58-14 10-10 24-12 36-8-10 4-16 10-20 18-4 14-18 22-34 20l-18 16 2-20c-8-2-16-6-24-12Z" />
          <path d="M88 142c12-12 24-14 36-8 6-6 14-8 22-4-6 2-10 6-12 12-4 8-12 12-22 10l-10 8 2-10c-6-2-12-4-16-8Z" />
          <circle cx="68" cy="222" r="9" />
          <circle cx="236" cy="222" r="9" />
          <circle cx="62" cy="158" r="8" />
          <circle cx="240" cy="162" r="8" />
          <path d="M58 290c14 14 28 14 42 0 14 14 28 14 42 0 14 14 28 14 42 0 14 14 28 14 42 0l-4 14c-14 10-26 10-38 0-14 10-28 10-42 0-14 10-28 10-42 0-12 10-24 10-38 0Z" />
        </g>
        <path d="M58 180c4-26 16-46 36-62" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    no: 216,
    title: 'Lounge chair no. 4',
    maker: 'Ingrid Hallström',
    made: '1956',
    size: 'Bent ash and wool, 78\xA0cm',
    story: 'Made for a ferry waiting room in Visby. Four were built. This is the one that didn’t get wet.',
    estimate: [6000, 9000],
    opens: 5000,
    limits: {},
    isHung: false,
    art: (
      <svg viewBox="0 0 380 340" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <path d="M70 326 118 206M300 326l-28-108" stroke="#7A431C" strokeWidth="13" strokeLinecap="round" />
        <path d="M112 330 150 214M340 330l-46-116" stroke="#C07A3A" strokeWidth="15" strokeLinecap="round" />
        <path d="M46 22c30-12 54 0 64 30l42 130c4 12 12 18 24 18h148c20 0 34 12 34 30 0 16-12 26-30 26H140c-26 0-42-12-50-36L36 60c-6-18-4-32 10-38Z" fill="#C4472B" />
        <path d="M62 40c14-4 24 4 30 20l42 134c6 18 18 28 38 28h148" fill="none" stroke="#E57452" strokeWidth="11" strokeLinecap="round" />
        <path d="M130 232h206" stroke="#9B3119" strokeWidth="9" strokeLinecap="round" />
        <path d="M108 148c40-24 110-26 168-12 26 6 38 22 36 40l-2 34" fill="none" stroke="#C07A3A" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    no: 217,
    title: 'Harbour, last light',
    maker: 'Marguerite Oyelaran',
    made: '1931',
    size: 'Oil on canvas, 92 by 122\xA0cm',
    story: 'Painted in one evening from the harbour wall. The sand in the lower left corner is real.',
    estimate: [12000, 18000],
    opens: 9500,
    limits: {p118: 16500, p204: 19000, p331: 13500, p87: 17500},
    isHung: true,
    art: (
      <svg viewBox="0 0 480 360" width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
        <path d="M0 0h480v360H0z" fill="#F2A65A" />
        <path d="M0 0h480v58c-80 26-150-8-240 12S80 88 0 66Z" fill="#6C4A7E" />
        <path d="M0 62c90 26 160-10 240-8s160 22 240-2v44c-70 18-140-6-230 4S80 122 0 104Z" fill="#B65C7A" />
        <path d="M0 102c80 20 160-6 250-10s160 12 230 0v36c-80 10-150-2-230 4S80 150 0 140Z" fill="#E57A5B" />
        <circle cx="318" cy="150" r="34" fill="#FFE9A8" />
        <path d="M0 176c40-30 84-40 130-26 30 10 46 24 74 32H0Z" fill="#3E3560" />
        <path d="M360 184c30-28 74-40 120-38v40Z" fill="#54407A" />
        <path d="M0 180h480v180H0z" fill="#27557A" />
        <path d="M0 182c120 8 240-6 480 4v22c-140 8-300-10-480 4Z" fill="#7E6A92" />
        <g strokeLinecap="round" fill="none">
          <path d="M284 196h70M296 210h48M276 226h84M300 242h40M288 260h64M306 278h26M292 298h52" stroke="#FFD98A" strokeWidth="7" />
          <path d="M20 224h70M130 216h80M40 250h50M180 250h70M380 222h72M400 254h54M20 286h90M150 296h80M370 290h90M60 326h110M230 334h100M384 330h70" stroke="#3F7FA6" strokeWidth="7" />
          <path d="M60 238h50M200 230h40M110 272h60M392 238h40M240 312h40M20 310h40M420 310h44" stroke="#1B3F63" strokeWidth="7" />
        </g>
        <path d="M112 90 114 252 52 238c10-60 30-110 60-148Z" fill="#FFF1D6" />
        <path d="M122 76c34 46 54 104 58 164l-60 12Z" fill="#E9563A" />
        <path d="M34 252h170c-10 24-28 36-52 36H84c-26 0-42-12-50-36Z" fill="#2A1E33" />
        <path d="M46 262h144" stroke="#F2A65A" strokeWidth="5" />
        <path d="M400 132v64h-28c4-26 12-46 28-64Z" fill="#FFF1D6" />
        <path d="M406 126c18 22 26 46 28 70h-28Z" fill="#FFD98A" />
        <path d="M362 200h82c-6 12-14 16-26 16h-32c-12 0-20-6-24-16Z" fill="#2A1E33" />
        <path d="M0 340c60-16 100-10 150 4s110 10 160 16H0Z" fill="#1B2B45" />
        <path d="M22 344v-44M54 344v-34M92 350v-40" stroke="#1B2B45" strokeWidth="9" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    no: 218,
    title: 'Singing bird, clockwork',
    maker: 'Bontemps workshop, Paris',
    made: 'About 1880',
    size: 'Brass, enamel and feather, 34\xA0cm',
    story: 'Wind it nine turns and it sings for forty seconds. The last owner used it as an alarm clock.',
    estimate: [8000, 12000],
    opens: 6500,
    limits: {p118: 9000, p204: 11500, p331: 12500, p87: 8000},
    isHung: false,
    art: (
      <svg viewBox="0 0 300 380" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <path d="M150 30v18" stroke="#A87A22" strokeWidth="8" />
        <circle cx="150" cy="24" r="14" fill="none" stroke="#D9A63A" strokeWidth="8" />
        <g fill="none" stroke="#D9A63A" strokeWidth="6">
          <path d="M42 286V160C42 92 92 46 150 46s108 46 108 114v126" />
          <path d="M80 286V160c0-60 28-112 70-112s70 52 70 112v126M118 286V160c0-62 12-110 32-110s32 48 32 110v126M42 168h216" strokeWidth="4" stroke="#C08F2C" />
        </g>
        <path d="M96 234h108" stroke="#8A5A2B" strokeWidth="9" strokeLinecap="round" />
        <path d="M88 212c-22 4-40 14-52 30 24 2 46-4 66-16Z" fill="#0F7E78" />
        <path d="M92 206c4-36 34-58 62-54 4-18 20-28 36-24 16 4 24 18 20 34-4 40-34 66-68 66-22 0-40-8-50-22Z" fill="#18A39B" />
        <path d="M112 206c18 8 44-2 52-30-26-8-50 6-52 30Z" fill="#F2B632" />
        <path d="M150 222c24-4 46-26 50-54-20 6-40 26-50 54Z" fill="#E9563A" />
        <circle cx="190" cy="150" r="5.500" fill="#1B1B1B" />
        <path d="M208 146l24 8-24 8Z" fill="#D9A63A" />
        <path d="M140 226v10M156 225v10" stroke="#8A5A2B" strokeWidth="5" strokeLinecap="round" />
        <path d="M28 286h244v18H28z" fill="#D9A63A" />
        <path d="M40 304h220l12 54H28Z" fill="#2B3F87" />
        <path d="M58 330c20-16 40 16 60 0s40 16 60 0 40 16 64 0" fill="none" stroke="#F2C860" strokeWidth="5" strokeLinecap="round" />
        <path d="M18 356h264v16H18z" fill="#C08F2C" />
        <path d="M270 326h18m0-14v28" stroke="#D9A63A" strokeWidth="8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    no: 219,
    title: 'Five rooms',
    maker: 'Teodor Vance',
    made: '1964',
    size: 'Acrylic on linen, 150 by 120\xA0cm',
    story: 'Vance said it was a plan of the flat he grew up in. The black room is the one he shared.',
    estimate: [20000, 30000],
    opens: 16000,
    limits: {p118: 24000, p204: 22000, p331: 19000, p87: 29000},
    isHung: true,
    art: (
      <svg viewBox="0 0 400 320" width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
        <path d="M0 0h400v320H0z" fill="#EFE3CC" />
        <path d="M18 20h150v176H18z" fill="#D8412F" />
        <path d="M182 20h84v96h-84z" fill="#F0B429" />
        <path d="M280 18h102v178H280z" fill="#23407E" />
        <path d="M182 130h84v66h-84z" fill="#1D1D1F" />
        <path d="M18 210h364v92H18z" fill="#E8A5A0" />
        <circle cx="93" cy="108" r="46" fill="#EFE3CC" />
        <path d="M280 196V96a51 51 0 0 1 102 0v100Z" fill="#6FA8C9" />
        <path d="M60 302v-46h46v46ZM170 302v-60h60v60Z" fill="#D8412F" />
        <circle cx="318" cy="256" r="28" fill="#F0B429" />
      </svg>
    ),
  },
];

/** Seconds the ring takes to drain, and how long the room thinks before each answer. */
const RING = 12;
const WAITS = [3, 5, 8, 4, 2, 9, 5, 3, 7, 10, 4, 6];
/** The house adds this to the hammer price. */
const FEE = 0.26;

const raiseFrom = (price: number) => (price < 5000 ? 200 : price < 20000 ? 500 : 1000);
const money = (amount: number) => \`$\${Math.round(amount).toLocaleString('en-US')}\`;

// ============= SALE =============

interface Bid {
  who: Bidder;
  amount: number;
  isAuto?: boolean;
}

interface Sale {
  at: number;
  bids: Bid[];
  left: number;
  isSold: boolean;
  /** What you will let the house bid for you, per lot. */
  limits: Record<number, number>;
  results: Record<number, Bid>;
}

const FIRST: Sale = {
  at: 2,
  bids: [
    {who: 'p331', amount: 9500},
    {who: 'p118', amount: 10000},
    {who: 'p87', amount: 10500},
    {who: 'you', amount: 11000},
    {who: 'p331', amount: 11500},
    {who: 'you', amount: 12000},
    {who: 'p204', amount: 12500},
  ],
  left: 9,
  isSold: false,
  limits: {},
  results: {215: {who: 'p87', amount: 4200}, 216: {who: 'you', amount: 7500}},
};

type Action = {type: 'tick'} | {type: 'bid'; amount: number} | {type: 'limit'; no: number; amount: number} | {type: 'next'};

const topOf = (sale: Sale): Bid | undefined => sale.bids[sale.bids.length - 1];

function askOf(sale: Sale): number {
  const top = topOf(sale);
  return top ? top.amount + raiseFrom(top.amount) : LOTS[sale.at].opens;
}

const withBid = (sale: Sale, bid: Bid): Sale => ({...sale, bids: [...sale.bids, bid], left: RING});

function run(sale: Sale, action: Action): Sale {
  const lot = LOTS[sale.at];
  const top = topOf(sale);
  const ask = askOf(sale);
  switch (action.type) {
    case 'limit':
      return {...sale, limits: {...sale.limits, [action.no]: action.amount}};
    case 'next':
      return sale.at + 1 < LOTS.length ? {...sale, at: sale.at + 1, bids: [], left: RING, isSold: false} : FIRST;
    case 'bid':
      return sale.isSold || action.amount < ask || top?.who === 'you' ? sale : withBid(sale, {who: 'you', amount: action.amount});
    default: {
      if (sale.isSold) return sale;
      if (top?.who !== 'you' && (sale.limits[lot.no] ?? 0) >= ask) return withBid(sale, {who: 'you', amount: ask, isAuto: true});
      const keen = (Object.keys(lot.limits) as Bidder[]).filter(who => who !== top?.who && (lot.limits[who] ?? 0) >= ask);
      const waited = RING - sale.left;
      if (keen.length && waited >= WAITS[sale.bids.length % WAITS.length]) return withBid(sale, {who: keen[(sale.bids.length * 2 + 1) % keen.length], amount: ask});
      if (sale.left > 1) return {...sale, left: sale.left - 1};
      return {...sale, left: 0, isSold: true, results: top ? {...sale.results, [lot.no]: top} : sale.results};
    }
  }
}

// ============= ROOM =============

interface Seat {
  who?: Bidder;
  x: number;
  hair: string;
  coat: string;
  cut: 'short' | 'bob' | 'bun' | 'curls' | 'bald';
}

const FRONT: Seat[] = [
  {who: 'p118', x: 100, hair: '#8A4B2A', coat: '#2F4A6B', cut: 'bob'},
  {who: 'p331', x: 288, hair: '#C9C3BA', coat: '#6B2F3A', cut: 'short'},
  {who: 'you', x: 476, hair: '#2B2320', coat: '#0F5A45', cut: 'curls'},
  {who: 'p204', x: 664, hair: '#D7A95B', coat: '#3B3344', cut: 'bun'},
];
const BACK: Seat[] = [
  {x: 30, hair: '#40332C', coat: '#4C5A55', cut: 'short'},
  {x: 194, hair: '#B98A4E', coat: '#54445A', cut: 'bun'},
  {x: 382, hair: '#E0C9A6', coat: '#4A4F66', cut: 'bald'},
  {x: 570, hair: '#5A3A28', coat: '#5C4A3E', cut: 'bob'},
  {x: 756, hair: '#2F2A31', coat: '#46586A', cut: 'short'},
  {x: 944, hair: '#A9683A', coat: '#5A4B52', cut: 'bob'},
];

/** Someone seen from behind, 160 wide, standing on y 260. */
function Sitter({hair, coat, cut}: Seat) {
  return (
    <>
      <path d="M-82 264c0-54 22-82 60-90h44c38 8 60 36 60 90Z" fill={coat} />
      <path d="M-15 150h30v34c-8 8-22 8-30 0Z" fill="#C98F6B" />
      {cut === 'bald' ? (
        <>
          <ellipse cx="0" cy="120" rx="37" ry="43" fill="#DDA982" />
          <path d="M-37 120c0 28 14 44 37 44s37-16 37-44c-8 18-20 24-37 24s-29-6-37-24Z" fill={hair} />
        </>
      ) : (
        <>
          <ellipse cx="-38" cy="128" rx="7" ry="11" fill="#C98F6B" />
          <ellipse cx="38" cy="128" rx="7" ry="11" fill="#C98F6B" />
          {cut === 'short' && <path d="M-38 124c0-32 14-48 38-48s38 16 38 48c-2 26-12 40-22 44h-32c-10-4-20-18-22-44Z" fill={hair} />}
          {cut === 'bob' && <path d="M-46 176c-6-60 2-102 46-102s52 42 46 102c-28 12-64 12-92 0Z" fill={hair} />}
          {cut === 'bun' && (
            <>
              <circle cx="0" cy="66" r="21" fill={hair} />
              <path d="M-39 126c0-32 14-46 39-46s39 14 39 46c-2 26-16 40-39 40s-37-14-39-40Z" fill={hair} />
            </>
          )}
          {cut === 'curls' && (
            <g fill={hair}>
              <circle cx="0" cy="118" r="42" />
              <circle cx="-34" cy="104" r="18" />
              <circle cx="34" cy="104" r="18" />
              <circle cx="-20" cy="80" r="18" />
              <circle cx="20" cy="80" r="18" />
              <circle cx="-34" cy="136" r="17" />
              <circle cx="34" cy="136" r="17" />
              <circle cx="0" cy="152" r="20" />
            </g>
          )}
        </>
      )}
    </>
  );
}

function Paddle({who, coat, isUp}: {who: Bidder; coat: string; isUp: boolean}) {
  return (
    <g {...stylex.props(s.arm, isUp && s.armUp)}>
      <path d="M62 262c2-52 6-86 10-120" stroke={coat} strokeWidth="30" strokeLinecap="round" fill="none" />
      <path d="M70 128 76 74" stroke="#B8894A" strokeWidth="9" strokeLinecap="round" />
      <circle cx="71" cy="124" r="14" fill={who === 'p87' ? '#A56C4C' : '#DDA982'} />
      <rect x="38" y="4" width="78" height="76" rx="14" fill={who === 'you' ? 'var(--you)' : '#FFFFFF'} transform="rotate(6 77 42)" />
      <text x="77" y="53" textAnchor="middle" transform="rotate(6 77 42)" {...stylex.props(s.paddleNo, who === 'you' && s.paddleYou)}>
        {PADDLES[who]}
      </text>
    </g>
  );
}

function Room({leader}: {leader?: Bidder}) {
  return (
    <svg viewBox="0 0 960 262" preserveAspectRatio="xMidYMax slice" {...stylex.props(s.crowd)} aria-hidden>
      {BACK.map(seat => (
        <g key={seat.x} transform={\`translate(\${seat.x} 40) scale(0.86)\`} opacity="0.92">
          <Sitter {...seat} />
        </g>
      ))}
      <g transform="translate(842 0)">
        <Paddle who="p87" coat="#23262E" isUp={leader === 'p87'} />
        <path d="M-74 264c0-56 20-84 56-92h36c36 8 56 36 56 92Z" fill="#23262E" />
        <path d="M-14 172 0 214l14-42Z" fill="#FFFFFF" />
        <path d="M-13 146h26v30L0 188l-13-12Z" fill="#8C5A3E" />
        <ellipse cx="0" cy="122" rx="31" ry="38" fill="#A56C4C" />
        <path d="M-34 122c-4-34 10-50 34-50s38 14 34 48c-6-16-14-22-20-26-14 10-32 10-42 8-4 6-6 12-6 20Z" fill="#1C1720" />
        <circle cx="-11" cy="124" r="3.500" fill="#1C1720" />
        <circle cx="13" cy="124" r="3.500" fill="#1C1720" />
        <path d="M-7 143c5 4 11 4 16 0" stroke="#5C3222" strokeWidth="3.500" fill="none" strokeLinecap="round" />
        <path d="M-48 262c-14-46-12-88 6-114" stroke="#23262E" strokeWidth="27" strokeLinecap="round" fill="none" />
        <rect x="-50" y="104" width="17" height="48" rx="8" fill="#F2F0EA" transform="rotate(8 -42 128)" />
        <circle cx="-42" cy="142" r="12" fill="#A56C4C" />
      </g>
      {FRONT.map(seat => (
        <g key={seat.x} transform={\`translate(\${seat.x} 0)\`}>
          {seat.who && <Paddle who={seat.who} coat={seat.coat} isUp={leader === seat.who} />}
          <Sitter {...seat} />
        </g>
      ))}
    </svg>
  );
}

// ============= GAVEL =============

function Gavel({left, isSold}: {left: number; isSold: boolean}) {
  const share = left / RING;
  const isClose = left <= 6;
  return (
    <svg viewBox="0 0 104 104" {...stylex.props(s.gavel)} aria-hidden>
      <circle cx="52" cy="52" r="46" {...stylex.props(s.ringTrack)} />
      <circle cx="52" cy="52" r="46" pathLength={1} strokeDashoffset={1 - share} transform="rotate(-90 52 52)" {...stylex.props(s.ring, isClose && s.ringClose, isSold && s.ringEmpty)} />
      <path d="M30 76h40" {...stylex.props(s.block)} />
      <g {...stylex.props(s.hammer, left <= 3 && s.hammerUp, isSold && s.hammerDown)}>
        <path d="M54 48 78 34" stroke="#9A6A34" strokeWidth="7" strokeLinecap="round" />
        <rect x="32" y="34" width="24" height="33" rx="5" fill="#7A4A22" transform="rotate(-30 44 50)" />
        <path d="M31 47l21-12M37 65l21-12" stroke="#D9A63A" strokeWidth="4" />
      </g>
    </svg>
  );
}

// ============= PAGE =============

export default function LiveAuctionRoom() {
  const [sale, send] = useReducer(run, FIRST);
  const [looking, setLooking] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<number, number>>({});

  useEffect(() => {
    const timer = setInterval(() => send({type: 'tick'}), 1000);
    return () => clearInterval(timer);
  }, []);

  const lot = LOTS[sale.at];
  const seen = LOTS[looking ?? sale.at];
  const isLive = seen.no === lot.no;
  const top = topOf(sale);
  const ask = askOf(sale);
  const raise = raiseFrom(ask);
  const isYours = top?.who === 'you';
  const wasIn = sale.bids.some(({who}) => who === 'you');
  const limit = sale.limits[seen.no] ?? 0;
  const floor = isLive ? ask : seen.opens;
  const wish = Math.max(draft[seen.no] ?? Math.round(((seen.estimate[0] + seen.estimate[1]) / 2 + 500) / 1000) * 1000, floor);
  const isLimitOn = limit >= floor && !sale.isSold;
  const result = sale.results[seen.no];
  const isPast = !isLive && result !== undefined;

  let call = \`\${sale.left} seconds\`;
  if (sale.isSold) call = 'Sold';
  else if (sale.left <= 3) call = 'Going twice';
  else if (sale.left <= 6) call = 'Going once';
  else if (!top) call = 'Who will start?';
  else call = 'Any more?';

  let state = \`Paddle \${top ? PADDLES[top.who] : ''} has it\`;
  if (top?.who === 'p87') state = 'Paddle 87 has it, by phone';
  if (!top) state = \`Opening at \${money(lot.opens)}\`;
  if (wasIn && !isYours) state = \`You were outbid by paddle \${top ? PADDLES[top.who] : ''}\`;
  if (isYours) state = 'You have it';
  if (sale.isSold) state = isYours ? 'It’s yours' : top ? \`It goes to paddle \${PADDLES[top.who]}\` : 'No bids. It goes home.';

  const setLimit = (amount: number) => send({type: 'limit', no: seen.no, amount});
  const stepWish = (by: number) => setDraft({...draft, [seen.no]: Math.max(floor, wish + by * raiseFrom(wish) * 2)});

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0}>
            <div {...stylex.props(s.header)}>
              <p {...stylex.props(s.house)}>
                Kestrel <span {...stylex.props(s.amp)}>&amp;</span> Gray
              </p>
              <nav {...stylex.props(s.lots)} aria-label="Lots this evening">
                {LOTS.map((item, index) => {
                  const sold = sale.results[item.no];
                  const isNow = index === sale.at;
                  return (
                    <button
                      key={item.no}
                      type="button"
                      aria-current={item.no === seen.no}
                      aria-label={\`Lot \${item.no}, \${item.title}, \${isNow && !sale.isSold ? 'on now' : sold ? \`sold for \${money(sold.amount)}\` : 'to come'}\`}
                      onClick={() => setLooking(isNow ? null : index)}
                      {...stylex.props(s.lot, item.no === seen.no && s.lotOn)}>
                      <span {...stylex.props(s.thumb)}>
                        <span {...stylex.props(item.isHung ? s.thumbHung : s.thumbStood)}>{item.art}</span>
                      </span>
                      <span {...stylex.props(s.lotText)}>
                        <span {...stylex.props(s.lotNo)}>{item.no}</span>
                        <span {...stylex.props(s.lotState, isNow && !sale.isSold && s.lotNow, sold?.who === 'you' && s.lotYours)}>
                          {isNow && !sale.isSold ? 'Now' : sold ? (sold.who === 'you' ? 'Yours' : money(sold.amount)) : 'To come'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <main {...stylex.props(s.body)}>
              <section {...stylex.props(s.room)} aria-label={\`Lot \${seen.no}\`}>
                <div {...stylex.props(s.light)} />
                <div {...stylex.props(s.show)}>
                  {seen.isHung ? (
                    <div key={seen.no} {...stylex.props(s.frame)}>
                      <div {...stylex.props(s.mat)}>{seen.art}</div>
                    </div>
                  ) : (
                    <div key={seen.no} {...stylex.props(s.stand)}>
                      <div {...stylex.props(s.object)}>{seen.art}</div>
                      <div {...stylex.props(s.plinth)} />
                    </div>
                  )}
                  <div {...stylex.props(s.label)}>
                    <h1 {...stylex.props(s.title)}>{seen.title}</h1>
                    <p {...stylex.props(s.labelLine)}>{seen.maker}</p>
                    <p {...stylex.props(s.labelLine)}>{seen.made}</p>
                    <p {...stylex.props(s.labelLine, s.labelSize)}>{seen.size}</p>
                    <p {...stylex.props(s.labelLine, s.labelGuess)}>
                      Estimate {money(seen.estimate[0])} to {money(seen.estimate[1])}
                    </p>
                  </div>
                </div>
                <Room leader={isLive ? top?.who : undefined} />
              </section>

              <aside {...stylex.props(s.side)} aria-label="Bidding">
                {isLive ? (
                  <>
                    <div {...stylex.props(s.callRow)}>
                      <Gavel left={sale.left} isSold={sale.isSold} />
                      <div>
                        <p {...stylex.props(s.call, !sale.isSold && sale.left <= 6 && s.callClose)} aria-live="polite">
                          {call}
                        </p>
                        <p {...stylex.props(s.state, isYours && s.stateYours, wasIn && !isYours && s.stateLost)} aria-live="polite">
                          {state}
                        </p>
                      </div>
                    </div>
                    <p key={top?.amount ?? 0} {...stylex.props(s.price)}>
                      {money(top?.amount ?? lot.opens)}
                    </p>

                    {sale.isSold ? (
                      <div {...stylex.props(s.after)}>
                        {isYours && top && (
                          <p {...stylex.props(s.fees)}>
                            {money(top.amount * (1 + FEE))} with the house’s 26%. We’ll write to you tonight.
                          </p>
                        )}
                        <button type="button" onClick={() => send({type: 'next'})} {...stylex.props(s.bid)}>
                          {sale.at + 1 < LOTS.length ? \`On to lot \${LOTS[sale.at + 1].no}\` : 'Sit through it again'}
                        </button>
                      </div>
                    ) : (
                      <div {...stylex.props(s.after)}>
                        <button type="button" disabled={isYours} onClick={() => send({type: 'bid', amount: ask})} {...stylex.props(s.bid)}>
                          {isYours ? 'The bid is with you' : \`Bid \${money(ask)}\`}
                        </button>
                        <div {...stylex.props(s.jumps)}>
                          {[2, 4, 8].map(times => (
                            <button key={times} type="button" disabled={isYours} aria-label={\`Bid \${money(ask + raise * times)}\`} onClick={() => send({type: 'bid', amount: ask + raise * times})} {...stylex.props(s.jump)}>
                              {money(ask + raise * times)}
                            </button>
                          ))}
                        </div>
                        <p {...stylex.props(s.fees)}>
                          {isYours && top ? \`You would pay \${money(top.amount * (1 + FEE))}\` : \`\${money(ask)} comes to \${money(ask * (1 + FEE))}\`} with the house’s 26%.
                        </p>
                      </div>
                    )}
                  </>
                ) : isPast ? (
                  <>
                    <p {...stylex.props(s.state, result.who === 'you' && s.stateYours)}>{result.who === 'you' ? 'You bought this' : \`Sold to paddle \${PADDLES[result.who]}\`}</p>
                    <p {...stylex.props(s.price)}>{money(result.amount)}</p>
                  </>
                ) : (
                  <>
                    <p {...stylex.props(s.state)}>Lot {seen.no} opens at</p>
                    <p {...stylex.props(s.price)}>{money(seen.opens)}</p>
                  </>
                )}

                {!isPast && !(isLive && sale.isSold) && (
                  <section {...stylex.props(s.auto, isLimitOn && s.autoOn)} aria-label="Bid for me">
                    <h2 {...stylex.props(s.h2)}>{isLimitOn ? \`Bidding for you up to \${money(limit)}\` : 'Bid for me, up to'}</h2>
                    {isLimitOn ? (
                      <Button label="Stop" variant="secondary" onClick={() => setLimit(0)} />
                    ) : (
                      <div {...stylex.props(s.autoRow)}>
                        <IconButton label="Less" variant="secondary" icon={<Icon icon={MinusIcon} size="sm" />} isDisabled={wish <= floor} onClick={() => stepWish(-1)} />
                        <output {...stylex.props(s.wish)}>{money(wish)}</output>
                        <IconButton label="More" variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => stepWish(1)} />
                        <span {...stylex.props(s.push)} />
                        <Button label="Set" variant="primary" onClick={() => setLimit(wish)} />
                      </div>
                    )}
                    {limit > 0 && !isLimitOn && <p {...stylex.props(s.passed)}>The price went past your {money(limit)}.</p>}
                  </section>
                )}

                {isLive ? (
                  <ol {...stylex.props(s.history)} aria-label="Bids so far">
                    {[...sale.bids].reverse().map((bid, i) => (
                      <li key={bid.amount} {...stylex.props(s.row, i === 0 && s.rowTop)}>
                        <span {...stylex.props(s.chip, bid.who === 'you' && s.chipYou)}>{PADDLES[bid.who]}</span>
                        <span {...stylex.props(s.who)}>{bid.who === 'you' ? (bid.isAuto ? 'You, by limit' : 'You') : bid.who === 'p87' ? 'By phone' : 'In the room'}</span>
                        <span {...stylex.props(s.amount)}>{money(bid.amount)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <>
                    <p {...stylex.props(s.story)}>{seen.story}</p>
                    <Button label={\`Back to lot \${lot.no}, on now\`} variant="secondary" onClick={() => setLooking(null)} />
                  </>
                )}
              </aside>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 1079px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Hoefler Text", "Iowan Old Style", "Palatino Linotype", Palatino, "Bitstream Charter", Charter, Georgia, serif';

const land = stylex.keyframes({from: {transform: 'translateY(14px)', opacity: 0}, to: {transform: 'none', opacity: 1}});
const arrive = stylex.keyframes({from: {opacity: 0, transform: 'scale(0.97)'}, to: {opacity: 1, transform: 'none'}});

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--wall': 'light-dark(#D9DCCF, #16302A)',
  '--wall-low': 'light-dark(#BFC5B4, #0E211D)',
  '--lamp': 'light-dark(rgba(255, 253, 240, 0.95), rgba(255, 240, 200, 0.2))',
  '--paper': 'light-dark(#FFFFFF, #14181A)',
  '--ink': 'light-dark(#17211E, #F1EFE8)',
  '--ink-soft': 'light-dark(#57635E, #A9B0AB)',
  '--rule': 'light-dark(#E1E4DD, #2A3133)',
  '--wash': 'light-dark(#F1F3ED, #1F2527)',
  '--you': 'light-dark(#0F6B4F, #55D6A4)',
  '--on-you': 'light-dark(#FFFFFF, #08241A)',
  '--lost': 'light-dark(#B5341C, #FF9C7E)',
  '--you-wash': 'light-dark(#DFF1E8, #14362A)',
  '--plinth': 'light-dark(#F6F6F1, #C9CEC4)',
  '--plinth-side': 'light-dark(#D5D9CC, #8F978C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #14181A)',
  '--color-accent': 'light-dark(#17211E, #F1EFE8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17211E)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--paper)', color: 'var(--ink)', fontFamily: 'var(--font-family-body)'},
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
    height: {default: 76, [PHONE]: 'auto'},
    flexDirection: {default: 'row', [PHONE]: 'column'},
    rowGap: 6,
    boxSizing: 'border-box',
    paddingInline: {default: 28, [PHONE]: 14},
    paddingBlock: {default: 0, [PHONE]: 10},
    backgroundColor: 'var(--paper)',
  },
  house: {margin: 0, fontFamily: SERIF, fontSize: {default: 28, [PHONE]: 22}, lineHeight: '32px', letterSpacing: '-0.01em', color: 'var(--ink)', whiteSpace: 'nowrap'},
  amp: {fontStyle: 'italic', color: 'var(--you)'},
  lots: {display: 'flex', gap: {default: 6, [PHONE]: 4}, minWidth: 0},
  lot: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: {default: '6px 14px 6px 6px', [STACK]: 6, [PHONE]: 5},
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--wash)'}},
    color: 'var(--ink)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--ink)'},
  },
  lotOn: {backgroundColor: 'var(--wash)', boxShadow: 'inset 0 0 0 2px var(--ink)'},
  thumb: {display: 'grid', placeItems: 'center', width: {default: 50, [PHONE]: 46}, height: {default: 46, [PHONE]: 40}, borderRadius: 9, backgroundColor: 'var(--wall)', overflow: 'hidden', flexShrink: 0},
  thumbHung: {display: 'block', width: '100%', height: '100%'},
  thumbStood: {display: 'block', width: '74%', height: '84%'},
  lotText: {display: {default: 'flex', '@media (max-width: 900px)': 'none'}, flexDirection: 'column'},
  lotNo: {fontSize: 15, lineHeight: '19px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  lotState: {fontSize: 13, lineHeight: '17px', color: 'var(--ink-soft)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  lotNow: {color: 'var(--lost)', fontWeight: 650},
  lotYours: {color: 'var(--you)', fontWeight: 650},

  body: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 432px', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(0, 1fr)', [STACK]: 'auto auto'},
    alignContent: {default: 'stretch', [STACK]: 'start'},
    height: '100%',
    overflowY: {default: 'hidden', [STACK]: 'auto'},
  },

  // ---- room ----
  room: {position: 'relative', minHeight: 0, height: {default: 'auto', [STACK]: 560, [PHONE]: 352}, overflow: 'hidden', backgroundImage: 'linear-gradient(var(--wall) 62%, var(--wall-low))'},
  light: {position: 'absolute', insetInline: 0, insetBlockStart: 0, height: '80%', backgroundImage: 'radial-gradient(ellipse 46% 74% at 42% 30%, var(--lamp), transparent)', pointerEvents: 'none'},
  show: {
    position: 'absolute',
    insetInline: {default: 40, [PHONE]: 12},
    insetBlockStart: {default: 40, [PHONE]: 18},
    height: {default: 'calc(100% - 250px)', [STACK]: 'calc(100% - 210px)', [PHONE]: 'calc(100% - 128px)'},
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: {default: 44, [PHONE]: 14},
  },
  frame: {
    height: '100%',
    maxHeight: 520,
    maxWidth: {default: 'calc(100% - 290px)', [PHONE]: 'calc(100% - 134px)'},
    aspectRatio: '4 / 3',
    boxSizing: 'border-box',
    padding: {default: 16, [PHONE]: 8},
    backgroundImage: 'linear-gradient(135deg, #E9C878, #A87A2E 38%, #D9B25C 60%, #8A6122)',
    boxShadow: '0 30px 50px rgba(10, 20, 15, 0.38), 0 4px 8px rgba(10, 20, 15, 0.3), inset 0 0 0 3px rgba(80, 50, 10, 0.35)',
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '420ms',
  },
  mat: {width: '100%', height: '100%', boxShadow: '0 0 0 3px #5E4116, inset 0 3px 8px rgba(0, 0, 0, 0.4)', overflow: 'hidden'},
  stand: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: {default: 'calc(100% + 84px)', [PHONE]: 'calc(100% + 50px)'},
    alignSelf: 'flex-start',
    width: {default: 400, [PHONE]: 180},
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '420ms',
  },
  object: {flexGrow: 1, minHeight: 0, maxHeight: 440, width: '88%', marginBlockEnd: -6, position: 'relative', zIndex: 1, filter: 'drop-shadow(0 8px 10px rgba(10, 20, 15, 0.3))'},
  plinth: {width: '100%', height: '30%', flexShrink: 0, backgroundImage: 'linear-gradient(90deg, var(--plinth) 74%, var(--plinth-side) 74%)', boxShadow: '0 -1px 0 rgba(10, 20, 15, 0.1)'},
  label: {
    boxSizing: 'border-box',
    width: {default: 226, [PHONE]: 120},
    flexShrink: 0,
    alignSelf: 'center',
    padding: {default: 18, [PHONE]: 9},
    backgroundColor: '#FFFFFF',
    color: '#17211E',
    boxShadow: '0 1px 2px rgba(10, 20, 15, 0.2), 0 8px 16px rgba(10, 20, 15, 0.14)',
  },
  title: {margin: 0, marginBlockEnd: {default: 10, [PHONE]: 5}, fontFamily: SERIF, fontSize: {default: 25, [PHONE]: 17}, lineHeight: {default: '29px', [PHONE]: '20px'}, fontWeight: 400, letterSpacing: '-0.01em', color: '#17211E', textWrap: 'balance'},
  labelLine: {margin: 0, fontSize: {default: 15, [PHONE]: 13}, lineHeight: {default: '21px', [PHONE]: '17px'}, color: '#4E5A55'},
  labelSize: {display: {default: 'block', [PHONE]: 'none'}},
  labelGuess: {marginBlockStart: {default: 10, [PHONE]: 5}, color: '#17211E', fontVariantNumeric: 'tabular-nums'},
  crowd: {position: 'absolute', overflow: 'visible', insetInline: 0, insetBlockEnd: 0, width: '100%', height: {default: 262, [STACK]: 220, [PHONE]: 116}},
  arm: {transform: 'translateY(150px)', transitionProperty: 'transform', transitionDuration: {default: '320ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.4, 0.5, 1)'},
  armUp: {transform: 'translateY(8px)'},
  paddleNo: {fontSize: 34, fontWeight: 750, letterSpacing: '-0.03em', fill: '#17211E', fontFamily: 'var(--font-family-body)'},
  paddleYou: {fill: 'var(--on-you)'},

  // ---- bidding ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    minHeight: 0,
    boxSizing: 'border-box',
    padding: {default: '24px 28px 0', [PHONE]: '16px 14px 24px'},
    backgroundColor: 'var(--paper)',
  },
  callRow: {display: 'flex', alignItems: 'center', gap: 16},
  gavel: {width: {default: 92, [PHONE]: 74}, height: {default: 92, [PHONE]: 74}, flexShrink: 0},
  ringTrack: {fill: 'none', stroke: 'var(--rule)', strokeWidth: 8},
  ring: {fill: 'none', stroke: 'var(--ink)', strokeWidth: 8, strokeLinecap: 'butt', strokeDasharray: 1, transitionProperty: 'stroke-dashoffset, stroke', transitionDuration: {default: '1000ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'linear'},
  ringClose: {stroke: 'var(--lost)'},
  ringEmpty: {opacity: 0},
  block: {stroke: 'var(--ink)', strokeWidth: 6, strokeLinecap: 'round'},
  hammer: {transformOrigin: '80px 34px', transitionProperty: 'transform', transitionDuration: {default: '260ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'cubic-bezier(0.5, 0, 0.9, 0.4)'},
  hammerUp: {transform: 'rotate(26deg)'},
  hammerDown: {transform: 'rotate(-10deg)', transitionDuration: '110ms'},
  call: {margin: 0, fontFamily: SERIF, fontSize: {default: 30, [PHONE]: 25}, lineHeight: {default: '34px', [PHONE]: '29px'}, letterSpacing: '-0.01em', color: 'var(--ink)'},
  callClose: {color: 'var(--lost)', fontStyle: 'italic'},
  state: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 550, color: 'var(--ink-soft)', textWrap: 'balance'},
  stateYours: {color: 'var(--you)'},
  stateLost: {color: 'var(--lost)'},
  price: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: {default: 92, [PHONE]: 72},
    lineHeight: 1,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums lining-nums',
    color: 'var(--ink)',
    animationName: {default: land, [REDUCED]: 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  after: {display: 'flex', flexDirection: 'column', gap: 10},
  bid: {
    height: 66,
    padding: 0,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'var(--you)', ':disabled': 'var(--you-wash)'},
    color: {default: 'var(--on-you)', ':disabled': 'var(--you)'},
    fontFamily: 'inherit',
    fontSize: 23,
    fontWeight: 700,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    transform: {default: 'none', ':active': 'scale(0.985)'},
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(1.08)'}},
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 2,
  },
  jumps: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8},
  jump: {
    height: 44,
    padding: 0,
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--rule)',
    borderRadius: 14,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--wash)'}},
    color: 'var(--ink)',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    cursor: {default: 'pointer', ':disabled': 'default'},
    opacity: {default: 1, ':disabled': 0.45},
    outline: {default: 'none', ':focus-visible': '3px solid var(--ink)'},
    outlineOffset: 2,
  },
  fees: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums'},

  auto: {display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'stretch', padding: 16, borderRadius: 18, backgroundColor: 'var(--wash)'},
  autoOn: {backgroundColor: 'var(--you-wash)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  h2: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums'},
  autoRow: {display: 'flex', alignItems: 'center', gap: 8},
  wish: {minWidth: 92, textAlign: 'center', fontSize: 22, lineHeight: '28px', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  push: {flexGrow: 1},
  passed: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--lost)', fontVariantNumeric: 'tabular-nums'},

  story: {margin: 0, paddingBlock: 6, fontFamily: SERIF, fontSize: 20, lineHeight: '29px', color: 'var(--ink)', textWrap: 'pretty'},

  history: {listStyle: 'none', margin: 0, padding: 0, flexGrow: 1, minHeight: 0, overflowY: {default: 'auto', [STACK]: 'visible'}, paddingBlockEnd: 16},
  row: {display: 'flex', alignItems: 'center', gap: 12, height: 44, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--rule)', color: 'var(--ink-soft)'},
  rowTop: {color: 'var(--ink)', fontWeight: 650},
  chip: {display: 'grid', placeItems: 'center', width: 42, height: 28, borderRadius: 7, boxShadow: 'inset 0 0 0 1.5px var(--ink-soft)', color: 'var(--ink)', fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  chipYou: {backgroundColor: 'var(--you)', color: 'var(--on-you)', boxShadow: 'none'},
  who: {flexGrow: 1, fontSize: 15, lineHeight: '20px'},
  amount: {fontSize: 16, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
});
`;export{e as default};