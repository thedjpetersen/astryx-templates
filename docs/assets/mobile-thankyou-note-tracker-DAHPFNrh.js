var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Gracenote: thank-you notes after a wedding, written one at a time at a desk.
 *
 * Frame: header with how many are left | the desk, holding the gift and the card
 * you are writing (or the envelope once it has gone) | a tray with an envelope
 * per household | dock.
 *
 * The tray is the progress bar: an empty outline still needs words, a plain
 * envelope is written, a stamped one is in the mail. The stamp is a picture of the
 * gift. Sending can be taken back.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one rose. Card and envelopes are paper, so they
 * stay paper-colored in dark mode, only dimmer.
 *
 * Fixture policy: nine fixed households, and "today" is July 4. No clock is read.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';

// ============= DATA =============

type GiftId = 'kettle' | 'quilt' | 'lamp' | 'bowls' | 'vase' | 'oil' | 'frame' | 'player' | 'plant';
type Note = {
  id: string;
  /** How the envelope reads. */
  to: string;
  dear: string;
  street: string;
  city: string;
  gift: string;
  art: GiftId;
  text: string;
  starters: string[];
  /** Postmark, once it has gone. */
  sent?: string;
};

const TODAY = 'JUL 4';

const NOTES: Note[] = [
  {
    id: 'osei',
    to: 'The Oseis',
    dear: 'Kwame and Abena',
    street: '88 Harrow Lane',
    city: 'Portland, OR 97214',
    gift: 'Reading lamp',
    art: 'lamp',
    text: 'The lamp is on every night. It has made one corner of the living room the only place either of us wants to sit. Come and fight us for the chair.',
    starters: [],
  },
  {
    id: 'alvarez',
    to: 'June and Min',
    dear: 'June and Min',
    street: '1402 Alder Street',
    city: 'Seattle, WA 98122',
    gift: 'Copper kettle',
    art: 'kettle',
    text: '',
    starters: ['The kettle whistles in two keys.', 'We use it every single morning.', 'Come over. We will make you tea.'],
  },
  {
    id: 'rose',
    to: 'Grandma Rose',
    dear: 'Grandma',
    street: '6 Mill Pond Road',
    city: 'Concord, NH 03301',
    gift: 'Wedding quilt',
    art: 'quilt',
    text: 'We found the square from your old blue dress. The quilt is on the bed, and it is staying there for the next fifty years.',
    starters: [],
  },
  {
    id: 'brennan',
    to: 'The Brennans',
    dear: 'Fiona and Pat',
    street: '31 Quay Row',
    city: 'Boston, MA 02110',
    gift: 'Mixing bowls',
    art: 'bowls',
    text: 'Theo has made three cakes since the bowls came. Two of them were good. Thank you for flying in, and for the dancing.',
    starters: [],
  },
  {
    id: 'lindqvist',
    to: 'Elsa Lindqvist',
    dear: 'Elsa',
    street: '209 Vine Street, 4B',
    city: 'Chicago, IL 60614',
    gift: 'Blue vase',
    art: 'vase',
    text: '',
    starters: ['The vase has not been empty once.', 'It catches the light at breakfast.', 'Tell us all about the new studio.'],
  },
  {
    id: 'dario',
    to: 'Uncle Dario',
    dear: 'Uncle Dario',
    street: '77 Orchard Way',
    city: 'Napa, CA 94558',
    gift: 'Olive oil',
    art: 'oil',
    text: 'One bottle is already gone. We put it on everything, including ice cream, because you told us to. You were right.',
    starters: [],
  },
  {
    id: 'patel',
    to: 'The Patels',
    dear: 'Nisha and Raj',
    street: '15 Sycamore Court',
    city: 'Austin, TX 78704',
    gift: 'Record player',
    art: 'player',
    text: 'We played the first song from the wedding on it, twice. The neighbors know the words now.',
    starters: [],
    sent: 'JUN 21',
  },
  {
    id: 'okafor',
    to: 'Chidi Okafor',
    dear: 'Chidi',
    street: '540 Third Avenue',
    city: 'New York, NY 10016',
    gift: 'Fiddle-leaf fig',
    art: 'plant',
    text: 'The fig has a new leaf. We have named the fig after you, so please visit it.',
    starters: [],
    sent: 'JUN 18',
  },
  {
    id: 'moreau',
    to: 'Moreau-Finch',
    dear: 'Celeste and Hugo',
    street: '12 Lantern Hill',
    city: 'Savannah, GA 31401',
    gift: 'Silver frame',
    art: 'frame',
    text: 'The photo of all of us on the steps is in your frame, by the front door. It is the first thing people see.',
    starters: [],
    sent: 'JUN 25',
  },
];

// ============= GIFTS =============

/** Each gift stands on y=96 in a 110 by 100 box. */
const GIFTS: Record<GiftId, ReactNode> = {
  kettle: (
    <>
      <path d="M34 34Q34 8 56 8T78 34" fill="none" stroke="#8A5233" strokeWidth="6" strokeLinecap="round" />
      <path d="M82 62L100 44L94 40L76 52Z" fill="#B4602F" />
      <path d="M22 78Q20 34 56 32T90 78Q90 94 74 96H38Q22 94 22 78Z" fill="#D07A41" />
      <path d="M34 78Q32 46 52 42" fill="none" stroke="#F3B98A" strokeWidth="6" strokeLinecap="round" />
      <path d="M40 33Q56 24 72 33Z" fill="#B4602F" />
      <circle cx="56" cy="25" r="5" fill="#8A5233" />
    </>
  ),
  quilt: (
    <>
      <rect x="12" y="40" width="86" height="56" rx="10" fill="#F4E8D8" />
      {[0, 1, 2, 3].map(x =>
        [0, 1].map(y => (
          <path
            key={\`\${x}\${y}\`}
            d={\`M\${26.500 + x * 19} \${46 + y * 21}l9 9l-9 9l-9 -9Z\`}
            fill={['#3E6BA8', '#C6455B', '#E3A73D', '#4F8A6B'][(x + y * 2) % 4]}
          />
        )),
      )}
      <path d="M12 86Q12 96 22 96H88Q98 96 98 86" fill="none" stroke="#C9B498" strokeWidth="4" />
      <path d="M18 40Q18 26 30 26H80Q92 26 92 40Z" fill="#3E6BA8" />
      <path d="M26 33H84" stroke="#86A8D6" strokeWidth="3" strokeDasharray="5 5" />
    </>
  ),
  lamp: (
    <>
      <path d="M8 96L34 40H76L102 96Z" fill="#FFE08A" opacity="0.35" />
      <path d="M55 40V90" stroke="#7A4A2A" strokeWidth="6" />
      <path d="M36 96Q36 86 55 86T74 96Z" fill="#7A4A2A" />
      <path d="M30 46L40 8H70L80 46Z" fill="#C6455B" />
      <path d="M44 12L37 42" stroke="#EE9AA6" strokeWidth="5" strokeLinecap="round" />
      <path d="M66 46V60" stroke="#E3A73D" strokeWidth="2" />
      <circle cx="66" cy="62" r="3" fill="#E3A73D" />
    </>
  ),
  bowls: (
    <>
      <path d="M30 24H80Q80 46 55 46T30 24Z" fill="#E3A73D" />
      <path d="M22 42H88Q88 68 55 68T22 42Z" fill="#4F8A6B" />
      <path d="M12 64H98Q98 96 66 96H44Q12 96 12 64Z" fill="#3E6BA8" />
      <path d="M12 64H98M22 42H88M30 24H80" stroke="#FFF8EC" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 74Q28 86 40 89" fill="none" stroke="#86A8D6" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  vase: (
    <>
      <path d="M50 48Q44 26 32 18M56 48V12M60 48Q66 28 80 22" fill="none" stroke="#4F8A6B" strokeWidth="3" />
      <circle cx="30" cy="16" r="10" fill="#F0B7C0" />
      <circle cx="56" cy="11" r="10" fill="#C6455B" />
      <circle cx="82" cy="20" r="10" fill="#E3A73D" />
      {[30, 56, 82].map((x, index) => (
        <circle key={x} cx={x} cy={[16, 11, 20][index]} r="3.500" fill="#FFF3D6" />
      ))}
      <path d="M46 42H66Q64 54 74 64T72 96H40Q28 76 38 64T46 42Z" fill="#3E6BA8" />
      <path d="M40 72Q38 80 42 88" fill="none" stroke="#9DBBE3" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  oil: (
    <>
      <path d="M34 10H46V28Q56 34 56 46V92Q56 96 52 96H28Q24 96 24 92V46Q24 34 34 28Z" fill="#5C6B2A" />
      <rect x="33" y="4" width="14" height="9" rx="2" fill="#7A4A2A" />
      <rect x="24" y="52" width="32" height="26" fill="#F7EBCB" />
      <path d="M34 70Q34 58 46 59Q46 70 34 70Z" fill="#7F9440" />
      <path d="M62 60H90L86 96H66Z" fill="#E9C94F" opacity="0.92" />
      <path d="M58 58H94" stroke="#FFF8EC" strokeWidth="5" strokeLinecap="round" />
      <circle cx="82" cy="50" r="7" fill="#7F9440" />
      <circle cx="69" cy="51" r="6" fill="#5C6B2A" />
    </>
  ),
  frame: (
    <>
      <path d="M74 60L92 96" stroke="#8C95A3" strokeWidth="6" strokeLinecap="round" />
      <rect x="16" y="10" width="70" height="86" rx="4" fill="#C3CAD5" />
      <rect x="16" y="10" width="70" height="86" rx="4" fill="none" stroke="#8C95A3" strokeWidth="3" />
      <rect x="26" y="20" width="50" height="66" fill="#CFE3EE" />
      <path d="M26 64H76V86H26Z" fill="#7FA37A" />
      <circle cx="43" cy="46" r="7" fill="#6B3F28" />
      <circle cx="59" cy="44" r="7" fill="#E1B08A" />
      <path d="M33 86V66Q33 55 43 55T51 66V86Z" fill="#33405C" />
      <path d="M51 86V64Q51 53 59 53T69 64V86Z" fill="#FFFFFF" />
    </>
  ),
  player: (
    <>
      <path d="M12 52L24 12H98V52Z" fill="#8A5636" />
      <path d="M22 48L31 19H90V48Z" fill="#6D4128" />
      <rect x="8" y="52" width="94" height="36" rx="5" fill="#A96C45" />
      <ellipse cx="48" cy="56" rx="33" ry="9" fill="#23212A" />
      <ellipse cx="48" cy="56" rx="11" ry="3.500" fill="#C6455B" />
      <path d="M90 50V58L66 60" fill="none" stroke="#D9DEE6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="82" cy="76" r="5" fill="#F4E8D8" />
      <path d="M18 76H60" stroke="#6D4128" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 8" />
      <path d="M20 88V96M90 88V96" stroke="#5B3420" strokeWidth="6" />
    </>
  ),
  plant: (
    <>
      <path d="M55 70V26" stroke="#7A4A2A" strokeWidth="4" />
      {[
        [55, 20, 0],
        [36, 30, -48],
        [75, 28, 48],
        [32, 52, -70],
        [78, 50, 70],
      ].map(([x, y, turn]) => (
        <g key={\`\${x}\`} transform={\`rotate(\${turn} \${x} \${y})\`}>
          <path d={\`M\${x} \${y + 18}Q\${x - 17} \${y + 6} \${x - 9} \${y - 10}T\${x + 9} \${y - 10}T\${x} \${y + 18}Z\`} fill={turn === 0 ? '#62A36F' : '#3F7F55'} />
          <path d={\`M\${x} \${y + 14}V\${y - 10}\`} stroke="#A6D3AC" strokeWidth="1.500" />
        </g>
      ))}
      <path d="M32 66H78L72 96H38Z" fill="#E0855B" />
      <rect x="29" y="62" width="52" height="9" rx="2" fill="#C96C43" />
    </>
  ),
};

function Gift({art, size}: {art: GiftId; size: number}) {
  return (
    <svg width={size} height={(size * 100) / 110} viewBox="0 0 110 100" aria-hidden="true">
      {GIFTS[art]}
    </svg>
  );
}

// ============= PAPER =============

const TINT: Record<GiftId, string> = {
  kettle: '#CDE3E1',
  quilt: '#F5DDA9',
  lamp: '#BFD3EA',
  bowls: '#F6D4CB',
  vase: '#F7E7B9',
  oil: '#D9E4C3',
  frame: '#F0C9CF',
  player: '#C9DDD0',
  plant: '#F9DCC0',
};

function Stamp({art, x, y, width}: {art: GiftId; x: number; y: number; width: number}) {
  const height = width * 1.16;
  const holes = 7;
  return (
    <g transform={\`translate(\${x} \${y})\`}>
      <rect width={width} height={height} fill="#FFFFFF" />
      {Array.from({length: holes}, (_, index) => {
        const along = (index + 0.5) / holes;
        return (
          <g key={index} fill="var(--paper)">
            <circle cx={along * width} cy="0" r={width / 24} />
            <circle cx={along * width} cy={height} r={width / 24} />
            <circle cx="0" cy={along * height} r={width / 24} />
            <circle cx={width} cy={along * height} r={width / 24} />
          </g>
        );
      })}
      <rect x={width * 0.09} y={width * 0.09} width={width * 0.82} height={height - width * 0.18} fill={TINT[art]} />
      <svg x={width * 0.13} y={height * 0.2} width={width * 0.74} height={width * 0.67} viewBox="0 0 110 100">
        {GIFTS[art]}
      </svg>
    </g>
  );
}

function Postmark({x, y, radius, date}: {x: number; y: number; radius: number; date: string}) {
  const [month, day] = date.split(' ');
  return (
    <g transform={\`translate(\${x} \${y}) rotate(-9)\`} fill="none" stroke="#3B3557" strokeOpacity="0.8">
      <circle r={radius} strokeWidth={radius / 14} />
      <circle r={radius * 0.8} strokeWidth={radius / 24} />
      {[-0.55, -0.18, 0.18, 0.55].map(row => (
        <path
          key={row}
          d={\`M\${radius * 1.05} \${row * radius}q\${radius * 0.24} \${-radius * 0.18} \${radius * 0.48} 0t\${radius * 0.48} 0t\${radius * 0.48} 0t\${radius * 0.48} 0\`}
          strokeWidth={radius / 14}
        />
      ))}
      <g fill="#3B3557" stroke="none" textAnchor="middle" fontWeight="700">
        <text y={-radius * 0.06} fontSize={radius * 0.46}>
          {month}
        </text>
        <text y={radius * 0.5} fontSize={radius * 0.56}>
          {day}
        </text>
      </g>
    </g>
  );
}

function SentEnvelope({note}: {note: Note}) {
  return (
    <div {...stylex.props(s.big, s.arrive)}>
      <svg viewBox="0 0 342 216" preserveAspectRatio="xMaxYMin meet" aria-hidden="true" {...stylex.props(s.fill)}>
        <g {...stylex.props(s.thump)}>
          <Stamp art={note.art} x={256} y={16} width={68} />
          <Postmark x={196} y={56} radius={31} date={note.sent ?? TODAY} />
        </g>
      </svg>
      <address {...stylex.props(s.address)}>
        <span {...stylex.props(s.addressName)}>{note.to}</span>
        <br />
        {note.street}
        <br />
        {note.city}
      </address>
    </div>
  );
}

function TrayEnvelope({note}: {note: Note}) {
  const isEmpty = note.text === '';
  return (
    <svg viewBox="0 0 110 72" aria-hidden="true" {...stylex.props(s.fill)}>
      {isEmpty ? (
        <rect x="1" y="1" width="108" height="70" rx="6" fill="none" stroke="var(--dash)" strokeWidth="1.600" strokeDasharray="5 4" />
      ) : (
        <>
          <rect width="110" height="72" rx="6" fill="var(--paper)" />
          {note.sent == null ? (
            <path d="M2 4L55 36L108 4" fill="none" stroke="var(--fold)" strokeWidth="1.600" />
          ) : (
            <>
              <Stamp art={note.art} x={81} y={6} width={23} />
              <Postmark x={52} y={18} radius={11} date={note.sent} />
            </>
          )}
        </>
      )}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #17110F)',
  '--color-background-body': 'light-dark(#F1E8E4, #0B0807)',
  '--color-background-muted': 'light-dark(rgba(80,30,30,.07), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(80,30,30,.07), rgba(255,255,255,.1))',
  '--color-accent': 'light-dark(#A8324A, #F59AA9)',
  '--color-text-accent': 'light-dark(#A8324A, #F59AA9)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0A14)',
  '--color-accent-muted': 'light-dark(#FBE4E7, #45202A)',
  '--desk': 'light-dark(#F6DFD8, #35211F)',
  '--paper': 'light-dark(#F3E6CF, #CDBCA0)',
  '--fold': 'light-dark(#D3BE9B, #A08E70)',
  '--card': 'light-dark(#FFFDF8, #EDE3D2)',
  '--ink': '#2B2742',
  '--ruled': 'light-dark(#E8DDCB, #D3C6AF)',
  '--dash': 'light-dark(#B99C92, #8D7067)',
} as unknown as CSSProperties;

const HAND = '"Bradley Hand", "Segoe Print", "Noteworthy", "Comic Neue", var(--font-family-body)';

const arrive = stylex.keyframes({
  from: {transform: 'translateY(40px) rotate(-2deg)', opacity: 0},
  to: {transform: 'none', opacity: 1},
});
const thump = stylex.keyframes({
  '0%': {transform: 'scale(1.5)', opacity: 0},
  '60%': {transform: 'scale(.97)', opacity: 1},
  '100%': {transform: 'scale(1)', opacity: 1},
});

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  dock: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  brand: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.015em'},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '31px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
});

const s = stylex.create({
  left: {paddingInlineEnd: '10px', fontWeight: 600, color: 'var(--color-text-accent)'},
  desk: {position: 'relative', paddingInline: '18px', paddingBlockEnd: '20px', backgroundColor: 'var(--desk)'},
  about: {display: 'flex', alignItems: 'flex-end', gap: '10px', minHeight: '116px'},
  aboutText: {paddingBlockEnd: '18px'},
  gift: {display: 'flex', flexShrink: 0, marginInlineEnd: '16px'},
  card: {
    position: 'relative',
    height: '232px',
    paddingInline: '22px',
    paddingBlockStart: '16px',
    paddingBlockEnd: '12px',
    borderRadius: '6px',
    color: 'var(--ink)',
    backgroundColor: 'var(--card)',
    boxShadow: 'var(--shadow-med)',
  },
  hand: {fontFamily: HAND, fontSize: '18px', lineHeight: '28px', color: 'var(--ink)'},
  dear: {margin: 0, fontSize: '20px'},
  words: {
    display: 'block',
    width: '100%',
    height: '140px',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    resize: 'none',
    backgroundColor: 'transparent',
    backgroundImage: 'linear-gradient(transparent 26px, var(--ruled) 26px, var(--ruled) 27px, transparent 27px)',
    backgroundSize: '100% 28px',
    backgroundAttachment: 'local',
    outlineWidth: '0px',
    outlineStyle: 'none',
    scrollbarWidth: 'none',
    '::placeholder': {color: '#8A8199'},
  },
  love: {margin: 0, textAlign: 'end'},
  starters: {position: 'absolute', insetInline: '14px', insetBlockStart: '50px', display: 'flex', flexDirection: 'column'},
  starter: {
    minHeight: '46px',
    paddingInline: '8px',
    paddingBlock: '4px',
    borderRadius: '10px',
    lineHeight: '21px',
    fontSize: '17px',
    color: '#A8324A',
    backgroundColor: {default: 'transparent', ':hover': 'rgba(168,50,74,.08)'},
  },
  big: {position: 'relative', height: '216px', marginBlockEnd: '16px', borderRadius: '6px', backgroundColor: 'var(--paper)', boxShadow: 'var(--shadow-med)'},
  fill: {display: 'block', width: '100%', height: '100%'},
  address: {
    position: 'absolute',
    insetInlineStart: '30%',
    insetBlockEnd: '34px',
    fontStyle: 'normal',
    fontFamily: HAND,
    fontSize: '16px',
    lineHeight: '23px',
    color: 'var(--ink)',
  },
  addressName: {fontSize: '21px', lineHeight: '28px'},
  arrive: {
    animationName: arrive,
    animationDuration: {default: '360ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(.2,.8,.3,1)',
    animationFillMode: 'both',
  },
  thump: {
    transformOrigin: '256px 56px',
    animationName: thump,
    animationDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationDelay: '260ms',
    animationFillMode: 'both',
  },
  tray: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
    gap: '12px',
    paddingInline: '18px',
    paddingBlock: '18px',
  },
  slot: {
    position: 'relative',
    aspectRatio: '110 / 72',
    borderRadius: '6px',
    boxShadow: {default: 'none', ':hover': '0 0 0 2px var(--dash)'},
  },
  slotOn: {boxShadow: '0 0 0 3px var(--canvas), 0 0 0 6px var(--color-accent)'},
  slotName: {
    position: 'absolute',
    insetInline: '7px',
    insetBlockEnd: '7px',
    fontSize: '13px',
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    color: '#2B2742',
  },
  slotEmpty: {color: 'var(--color-text-primary)'},
});

// ============= PAGE =============

export default function MobileThankyouNoteTracker() {
  const [notes, setNotes] = useState(NOTES);
  const [openId, setOpenId] = useState(NOTES[0].id);

  const note = notes.find(each => each.id === openId) ?? notes[0];
  const left = notes.filter(each => each.sent == null).length;
  const next = notes.find(each => each.sent == null && each.id !== note.id);
  const patch = (change: Partial<Note>) =>
    setNotes(list => list.map(each => (each.id === note.id ? {...each, ...change} : each)));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true">
            <rect x="1" y="3" width="26" height="19" rx="3" fill="var(--color-accent)" />
            <path d="M2 5L14 14L26 5" fill="none" stroke="var(--canvas)" strokeWidth="2.200" />
          </svg>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            Thank-you notes
          </Heading>
          <span aria-live="polite" {...stylex.props(shell.body, s.left)}>
            {left === 0 ? 'All sent' : \`\${left} to go\`}
          </span>
        </header>

        <main {...stylex.props(shell.scroll)}>
          <section {...stylex.props(s.desk)}>
            <div {...stylex.props(s.about)}>
              <div {...stylex.props(shell.grow, s.aboutText)}>
                <Heading level={2} xstyle={shell.title}>
                  {note.gift}
                </Heading>
                <p {...stylex.props(shell.body)}>from {note.to.replace(/^The /, 'the ')}</p>
              </div>
              <span {...stylex.props(s.gift)}>
                <Gift art={note.art} size={112} />
              </span>
            </div>
            {note.sent == null ? (
              <div key={note.id} {...stylex.props(s.card)}>
                <p {...stylex.props(s.hand, s.dear)}>Dear {note.dear},</p>
                <textarea
                  aria-label={\`Note to \${note.to}\`}
                  value={note.text}
                  maxLength={190}
                  onChange={event => patch({text: event.target.value})}
                  {...stylex.props(s.hand, s.words)}
                />
                {note.text === '' && (
                  <div {...stylex.props(s.starters)}>
                    {note.starters.map(line => (
                      <button key={line} type="button" onClick={() => patch({text: \`\${line} \`})} {...stylex.props(shell.tap, s.hand, s.starter)}>
                        {line}
                      </button>
                    ))}
                  </div>
                )}
                <p {...stylex.props(s.hand, s.love)}>Love, Ada and Theo</p>
              </div>
            ) : (
              <SentEnvelope key={\`\${note.id}-sent\`} note={note} />
            )}
          </section>

          <div role="radiogroup" aria-label="Everyone you are thanking" {...stylex.props(s.tray)}>
            {notes.map(each => {
              const isOn = each.id === note.id;
              const state = each.sent != null ? 'sent' : each.text === '' ? 'not written yet' : 'written, not sent';
              return (
                <button
                  key={each.id}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  aria-label={\`\${each.to}, \${each.gift}, \${state}\`}
                  onClick={() => setOpenId(each.id)}
                  {...stylex.props(shell.tap, s.slot, isOn && s.slotOn)}>
                  <TrayEnvelope note={each} />
                  <span {...stylex.props(s.slotName, each.text === '' && s.slotEmpty)}>{each.to}</span>
                </button>
              );
            })}
          </div>
        </main>

        <footer {...stylex.props(shell.dock)}>
          {note.sent == null ? (
            <Button
              label={note.text.trim() === '' ? 'Pick a first line, or write your own' : 'Seal and send'}
              variant="primary"
              width="100%"
              isDisabled={note.text.trim() === ''}
              xstyle={shell.cta}
              onClick={() => patch({sent: TODAY, text: note.text.trim()})}
            />
          ) : (
            <>
              <Button
                label="Take it back"
                variant="secondary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => patch({sent: undefined})}
              />
              {next && (
                <Button
                  label="Next note"
                  variant="primary"
                  width="100%"
                  xstyle={shell.cta}
                  onClick={() => setOpenId(next.id)}
                />
              )}
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};