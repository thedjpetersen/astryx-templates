var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live Auction Room: a seat in the saleroom, with a paddle.
 *
 * Frame: LayoutHeader (house name, the evening's five lots) | LayoutContent:
 * the room, then a bidding column. The room is a wall with the lot hung or
 * photographed in front of you, its label beside it, and the backs of everyone's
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
 * Fixture policy: five photographed lots, authored bidders, waits and limits.
 * The only clock is a one second tick. No randomness; photographs are local.
 */

import {useEffect, useReducer, useState, type CSSProperties} from 'react';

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
  /** Hung lots bring their own frame. The rest are shown as a mounted photograph. */
  isHung: boolean;
  photo: Photo;
}

/** Part of a photograph, as shares of its width and height. */
type Crop = readonly [left: number, top: number, width: number, height: number];
interface Photo {
  src: string;
  alt: string;
  /** Width over height of the shown part. */
  shape: number;
  crop?: Crop;
  /** A closer crop for the small picture in the header. */
  small?: Crop;
}
function catalog(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/catalog/\${name}.webp\`;
}
function smb(name: string): string {
  return \`\${import.meta.env.BASE_URL}images/smb/\${name}.webp\`;
}

const LOTS: Lot[] = [
  {
    no: 215,
    title: 'Three shelves of stoneware',
    maker: 'Halloran Pottery, Cornwall',
    made: '1962 to 1971',
    size: 'Vases, cups and bowls, tallest 44 cm',
    story: 'One potter, one kiln and nine winters. The family asks only that they stay together.',
    estimate: [3000, 5000],
    opens: 2400,
    limits: {},
    isHung: false,
    photo: {src: smb('smb-artisan-boutique-shop'), alt: 'Pale and terracotta stoneware on three plaster shelves', shape: 4 / 3, crop: [0.16, 0, 0.75, 1], small: [0.22, 0.02, 0.5, 0.82]},
  },
  {
    no: 216,
    title: 'Lounge chair no. 4',
    maker: 'Ingrid Hallström',
    made: '1956',
    size: 'Bent ash and wool, 78 cm',
    story: 'Made for a ferry waiting room in Visby. Four were built. This is the one that didn’t get wet.',
    estimate: [6000, 9000],
    opens: 5000,
    limits: {},
    isHung: false,
    photo: {src: catalog('ecom-chair-nordic'), alt: 'A low lounge chair in cream wool with bent ash arms, in window light', shape: 4 / 3, small: [0.3, 0.44, 0.5, 0.56]},
  },
  {
    no: 217,
    title: 'Harbour, last light',
    maker: 'Marguerite Oyelaran',
    made: '1931',
    size: 'Oil on canvas, 92 by 122 cm',
    story: 'Painted in one evening from the harbour wall. The sand in the lower left corner is real.',
    estimate: [12000, 18000],
    opens: 9500,
    limits: {p118: 16500, p204: 19000, p331: 13500, p87: 17500},
    isHung: true,
    photo: {src: catalog('life-auction-painting'), alt: 'Oil painting of sailing boats on a gold evening sea, in a carved gilt frame', shape: 1.2, crop: [0.1785, 0.191, 0.643, 0.7145], small: [0.27, 0.32, 0.46, 0.46]},
  },
  {
    no: 218,
    title: 'Field watch, hand wound',
    maker: 'Aldous & Pike, Biel',
    made: '1968',
    size: 'Steel, olive dial, leather strap, 38 mm',
    story: 'Wound every morning for forty-one years by the same person, at the same window. It gains four seconds a day.',
    estimate: [8000, 12000],
    opens: 6500,
    limits: {p118: 9000, p204: 11500, p331: 12500, p87: 8000},
    isHung: false,
    photo: {src: catalog('ecom-fieldwatch'), alt: 'A steel field watch with an olive dial and brown leather strap on dark stone', shape: 4 / 3, small: [0.18, 0.12, 0.56, 0.72]},
  },
  {
    no: 219,
    title: 'The blue coupé',
    maker: 'Officine Valdarno',
    made: '1964',
    size: 'Midnight blue over black leather, 4.4 m',
    story: 'One owner, one colour and 31,000 kilometres. The garage it lived in was heated. The house was not.',
    estimate: [20000, 30000],
    opens: 16000,
    limits: {p118: 24000, p204: 22000, p331: 19000, p87: 29000},
    isHung: false,
    photo: {src: smb('smb-auto-repair-detailing'), alt: 'A midnight blue 1960s coupé with wire wheels on a polished workshop floor', shape: 4 / 3, crop: [0.13, 0.08, 0.69, 0.92], small: [0.2, 0.3, 0.6, 0.6]},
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

// ============= PHOTOGRAPHS =============

const WHOLE: Crop = [0, 0, 1, 1];

/** Shows one part of a photograph, filling whatever box it is put in. */
function Picture({photo, isSmall = false}: {photo: Photo; isSmall?: boolean}) {
  const [left, top, width, height] = (isSmall ? photo.small : photo.crop) ?? WHOLE;
  const place = {width: \`\${100 / width}%\`, height: \`\${100 / height}%\`, left: \`\${(-left / width) * 100}%\`, top: \`\${(-top / height) * 100}%\`};
  return <img src={photo.src} alt={isSmall ? '' : photo.alt} style={place} {...stylex.props(s.photo)} />;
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
                        <Picture photo={item.photo} isSmall />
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
                  <div key={seen.no} {...stylex.props(seen.isHung ? s.frame : s.mount)}>
                    <div style={{aspectRatio: seen.photo.shape}} {...stylex.props(s.crop)}>
                      <Picture photo={seen.photo} />
                    </div>
                  </div>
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
  thumb: {position: 'relative', display: 'block', width: {default: 50, [PHONE]: 46}, height: {default: 46, [PHONE]: 40}, borderRadius: 9, backgroundColor: 'var(--wall)', overflow: 'hidden', flexShrink: 0},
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
  // The carved gilt frame is in the photograph, so this only hangs it on the wall.
  frame: {
    flexShrink: 0,
    width: {default: 'min(calc(100% - 270px), calc((100dvh - 330px) * 1.2), 624px)', [STACK]: 'min(calc(100% - 270px), 416px)', [PHONE]: 'calc(100% - 134px)'},
    boxShadow: '0 30px 50px rgba(10, 20, 15, 0.42), 0 5px 10px rgba(10, 20, 15, 0.34)',
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '420ms',
  },
  mount: {
    flexShrink: 0,
    width: {default: 'min(calc(100% - 270px), calc((100dvh - 330px) * 1.2), 624px)', [STACK]: 'min(calc(100% - 270px), 416px)', [PHONE]: 'calc(100% - 134px)'},
    boxSizing: 'border-box',
    padding: {default: 14, [PHONE]: 7},
    backgroundColor: '#FFFFFF',
    boxShadow: '0 18px 32px rgba(10, 20, 15, 0.26), 0 2px 5px rgba(10, 20, 15, 0.2)',
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '420ms',
  },
  crop: {position: 'relative', width: '100%', overflow: 'hidden'},
  photo: {position: 'absolute', display: 'block', maxWidth: 'none', objectFit: 'fill'},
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
  labelLine: {margin: 0, fontSize: {default: 15, [PHONE]: 13}, lineHeight: {default: '21px', [PHONE]: '17px'}, color: '#4E5A55', textWrap: 'balance'},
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