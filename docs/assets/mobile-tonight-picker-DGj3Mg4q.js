var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Nightcap: a household settling on one movie before it gets too late.
 *
 * Frame: header with the bedtime | two posters, pick the one you would rather
 * watch | the rest of the stack | dock.
 * When one is left: the ticket, and lights you can dim.
 *
 * The winner stays up and meets the next poster, so eight movies take seven taps at
 * most. Bedtime does real work: anything that would still be running drops out,
 * and comes back if you move the time. Everybody has one veto.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens for chrome, one marquee gold. The posters keep their own
 * colors in both modes.
 *
 * Fixture policy: eight made-up movies with drawn posters, starting at 8:15 PM. No
 * clock is read.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {BanIcon, CoinsIcon, MinusIcon, PlusIcon, Undo2Icon} from 'lucide-react';

// ============= POSTERS =============

/** Every poster is a 120 by 178 drawing with its title in it. */
const POSTERS: Record<string, ReactNode> = {
  river: (
    <>
      <rect width="120" height="178" fill="#14284B" />
      <circle cx="78" cy="42" r="22" fill="#F6E3A8" />
      <circle cx="70" cy="37" r="5" fill="#E4CC86" />
      <path d="M0 86L24 58L46 82L70 60L98 88L120 72V120H0Z" fill="#0C1B36" />
      <path d="M58 92Q86 104 62 118T54 178H120V92Z" fill="#2A5B8C" />
      <path d="M70 102H84M66 112H90M72 124H98M70 138H104" stroke="#F6E3A8" strokeWidth="3" strokeLinecap="round" />
      <path d="M78 152H104L98 160H84Z" fill="#C74B33" />
      <path d="M91 152V136L101 150Z" fill="#FFF7E0" />
      <text x="10" y="150" fontSize="17" fontWeight="700" fill="#F6E3A8">
        River
      </text>
      <text x="10" y="167" fontSize="17" fontWeight="700" fill="#F6E3A8">
        light
      </text>
    </>
  ),
  liars: (
    <>
      <rect width="120" height="178" fill="#C22F3D" />
      <path d="M0 0H120V22Q104 34 90 22T60 22T30 22T0 22Z" fill="#7E1622" />
      <path d="M22 56Q48 46 70 58Q70 100 46 110Q22 96 22 56Z" fill="#FFF4E6" />
      <path d="M31 70Q38 64 45 71Q38 76 31 70ZM52 71Q58 65 64 70Q59 77 52 71Z" fill="#7E1622" />
      <path d="M36 88Q47 100 58 88Q47 93 36 88Z" fill="#7E1622" />
      <path d="M58 76Q80 64 104 72Q106 116 80 128Q58 116 58 76Z" fill="#231522" />
      <path d="M67 88Q74 82 81 89Q74 94 67 88ZM87 88Q93 82 99 86Q95 94 87 88Z" fill="#F7C64B" />
      <path d="M70 112Q81 100 92 110Q81 106 70 112Z" fill="#F7C64B" />
      <text x="60" y="151" textAnchor="middle" fontSize="16" fontWeight="700" fill="#FFF4E6">
        Party of
      </text>
      <text x="60" y="169" textAnchor="middle" fontSize="19" fontWeight="700" fill="#F7C64B">
        Liars
      </text>
    </>
  ),
  diner: (
    <>
      <rect width="120" height="178" fill="#0E3A40" />
      <path d="M0 118H120V178H0Z" fill="#08262B" />
      <rect x="10" y="66" width="100" height="56" fill="#D8573F" />
      <rect x="6" y="60" width="108" height="9" fill="#F3E7CC" />
      <rect x="18" y="76" width="84" height="28" fill="#FFD983" />
      <path d="M46 76V104M74 76V104" stroke="#D8573F" strokeWidth="3" />
      <path d="M28 104V96Q28 90 33 90T38 96V104ZM56 104V94Q56 88 61 88T66 94V104Z" fill="#3B2030" />
      <circle cx="33" cy="86" r="4" fill="#3B2030" />
      <circle cx="61" cy="84" r="4" fill="#3B2030" />
      <path d="M22 60V28M98 60V28" stroke="#F3E7CC" strokeWidth="3" />
      <rect x="16" y="14" width="88" height="28" rx="14" fill="none" stroke="#FF8FA3" strokeWidth="3" />
      <text x="60" y="34" textAnchor="middle" fontSize="16" fontWeight="700" fill="#9AF0E2">
        OPEN
      </text>
      <text x="60" y="148" textAnchor="middle" fontSize="14" fontWeight="700" fill="#F3E7CC">
        Small Hours
      </text>
      <text x="60" y="167" textAnchor="middle" fontSize="19" fontWeight="700" fill="#FF8FA3">
        Diner
      </text>
    </>
  ),
  comet: (
    <>
      <rect width="120" height="178" fill="#F6C945" />
      <path d="M-4 128Q40 96 66 62" fill="none" stroke="#FFF6D8" strokeWidth="18" strokeLinecap="round" />
      <path d="M8 138Q48 108 70 72" fill="none" stroke="#EE7F3B" strokeWidth="6" strokeLinecap="round" />
      <path d="M52 66L108 26L92 82L76 70L70 86L68 66Z" fill="#FFFFFF" />
      <path d="M68 66L108 26L76 70Z" fill="#CFE2EE" />
      <path d="M24 30l3 7l7 1l-5 5l1 7l-6 -4l-6 4l1 -7l-5 -5l7 -1Z" fill="#EE7F3B" />
      <path d="M96 104l2 5l5 1l-4 3l1 5l-4 -3l-4 3l1 -5l-4 -3l5 -1Z" fill="#EE7F3B" />
      <text x="12" y="150" fontSize="20" fontWeight="700" fill="#3A2A5E">
        Paper
      </text>
      <text x="12" y="169" fontSize="20" fontWeight="700" fill="#3A2A5E">
        Comet
      </text>
    </>
  ),
  quarry: (
    <>
      <rect width="120" height="178" fill="#A9BDB4" />
      <path d="M0 74L16 40L30 74ZM22 78L42 24L62 78ZM52 76L72 34L92 76ZM80 80L102 22L124 80Z" fill="#5B7A70" />
      <path d="M-8 96L12 52L32 96ZM86 98L106 48L130 98Z" fill="#2E4A44" />
      <path d="M0 88Q60 76 120 90V178H0Z" fill="#DCE3DA" />
      <ellipse cx="60" cy="114" rx="44" ry="17" fill="#1B2B2A" />
      <ellipse cx="60" cy="118" rx="35" ry="11" fill="#0B1414" />
      <path d="M60 98V84M56 90H64" stroke="#C74B33" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="80" r="4" fill="#C74B33" />
      <text x="60" y="152" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1B2B2A">
        Quarry
      </text>
      <text x="60" y="168" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1B2B2A">
        Hollow
      </text>
    </>
  ),
  second: (
    <>
      <rect width="120" height="178" fill="#EE5D2B" />
      <circle cx="60" cy="68" r="46" fill="#FFF1DB" />
      <path d="M60 26V34M60 102V110M18 68H26M94 68H102" stroke="#241B2F" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 68L82 40M60 68L42 58" stroke="#241B2F" strokeWidth="5" strokeLinecap="round" />
      <path d="M64 14L54 50L70 62L52 84L62 124" fill="none" stroke="#EE5D2B" strokeWidth="6" />
      <circle cx="60" cy="68" r="5" fill="#241B2F" />
      <text x="60" y="142" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFF1DB">
        The Split
      </text>
      <text x="60" y="166" textAnchor="middle" fontSize="24" fontWeight="700" fill="#241B2F">
        Second
      </text>
    </>
  ),
  signal: (
    <>
      <rect width="120" height="178" fill="#3A2366" />
      <circle cx="88" cy="34" r="17" fill="#F08CB0" />
      <path d="M62 44Q92 38 114 20" fill="none" stroke="#F9D9A0" strokeWidth="4" strokeLinecap="round" />
      <path d="M18 26h2M40 14h2M30 56h2M104 66h2M58 20h2M12 84h2" stroke="#FFFFFF" strokeWidth="2.500" strokeLinecap="round" />
      <path d="M0 128Q60 112 120 128V178H0Z" fill="#1D1138" />
      <path d="M40 122L54 96L68 122" fill="none" stroke="#C9BCE8" strokeWidth="4" />
      <path d="M30 70Q36 102 72 100Q58 96 48 88T30 70Z" fill="#EDE6FB" />
      <path d="M50 86L62 70" stroke="#EDE6FB" strokeWidth="3" />
      <circle cx="63" cy="68" r="4" fill="#F9D9A0" />
      <path d="M72 72Q78 66 74 58M80 78Q90 66 84 52" fill="none" stroke="#7DE0D2" strokeWidth="3" strokeLinecap="round" />
      <text x="60" y="151" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7DE0D2">
        Signal from
      </text>
      <text x="60" y="169" textAnchor="middle" fontSize="18" fontWeight="700" fill="#EDE6FB">
        Meridian
      </text>
    </>
  ),
  sisters: (
    <>
      <rect width="120" height="178" fill="#EBA9B4" />
      <path d="M0 0H120V178H0Z" fill="none" />
      {[12, 36, 60, 84, 108].map(x => (
        <path key={x} d={\`M\${x} 0V126\`} stroke="#E091A0" strokeWidth="8" />
      ))}
      {[
        [32, 46, '#5A2A3E', '#F5D3B3'],
        [88, 46, '#C96C2E', '#FBE0C8'],
        [60, 90, '#23202E', '#B77B52'],
      ].map(([x, y, hair, face]) => (
        <g key={\`\${x}\`} transform={\`translate(\${x} \${y})\`}>
          <ellipse rx="22" ry="27" fill="#C9963B" />
          <ellipse rx="17" ry="22" fill="#FFF7EC" />
          <path d="M-12 12Q-14 -16 0 -16T12 12Z" fill={\`\${hair}\`} />
          <ellipse cy="-2" rx="7" ry="9" fill={\`\${face}\`} />
          <path d="M-13 18Q-10 8 0 8T13 18Q7 22 0 22T-13 18Z" fill="#7C2F48" />
        </g>
      ))}
      <path d="M0 126H120V178H0Z" fill="#7C2F48" />
      <text x="60" y="146" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FBE0C8">
        The Wexford
      </text>
      <text x="60" y="167" textAnchor="middle" fontSize="20" fontWeight="700" fill="#FFF7EC">
        Sisters
      </text>
    </>
  ),
};

// ============= DATA =============

type Movie = {id: string; name: string; minutes: number; about: string; wantedBy: string};

const MOVIES: Movie[] = [
  {id: 'river', name: 'Riverlight', minutes: 104, about: 'A ferryman takes one last passenger.', wantedBy: 'Sam'},
  {id: 'liars', name: 'Party of Liars', minutes: 116, about: 'Eight guests. One of them is telling the truth.', wantedBy: 'Riley'},
  {id: 'comet', name: 'Paper Comet', minutes: 90, about: 'A girl mails letters to the sky.', wantedBy: 'Jo'},
  {id: 'second', name: 'The Split Second', minutes: 101, about: 'A robbery, eleven times over.', wantedBy: 'Sam'},
  {id: 'diner', name: 'Small Hours Diner', minutes: 97, about: 'Nobody orders the pie. Somebody should.', wantedBy: 'Riley'},
  {id: 'signal', name: 'Signal from Meridian', minutes: 113, about: 'The reply arrives before the message.', wantedBy: 'Jo'},
  {id: 'quarry', name: 'Quarry Hollow', minutes: 153, about: 'The town voted to fill it in. It did not agree.', wantedBy: 'Riley'},
  {id: 'sisters', name: 'The Wexford Sisters', minutes: 139, about: 'Three portraits, one of them missing.', wantedBy: 'Sam'},
];

const PEOPLE = ['Sam', 'Riley', 'Jo'];
const START = 20 * 60 + 15;

type State = {
  /** The two posters on screen, by side. A winner keeps its side. */
  sides: [string | null, string | null];
  out: string[];
  vetoes: Record<string, string>;
  bedtime: number;
};

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  return \`\${hour % 12 === 0 ? 12 : hour % 12}:\${String(minutes % 60).padStart(2, '0')} \${hour < 12 ? 'AM' : 'PM'}\`;
}

function length(minutes: number): string {
  return \`\${Math.floor(minutes / 60)} hr \${minutes % 60 === 0 ? '' : \`\${minutes % 60} min\`}\`.trim();
}

function isIn(movie: Movie, state: State): boolean {
  return !state.out.includes(movie.id) && START + movie.minutes <= state.bedtime;
}

/** Keeps whoever is still in on its side, and fills an empty side from the stack. */
function deal(state: State): State {
  const alive = MOVIES.filter(movie => isIn(movie, state)).map(movie => movie.id);
  const sides: State['sides'] = [
    alive.includes(state.sides[0] ?? '') ? state.sides[0] : null,
    alive.includes(state.sides[1] ?? '') ? state.sides[1] : null,
  ];
  const stack = alive.filter(id => !sides.includes(id));
  if (sides[0] == null) sides[0] = stack.shift() ?? null;
  if (sides[1] == null) sides[1] = stack.shift() ?? null;
  return {...state, sides};
}

const FIRST_STATE = deal({sides: [null, null], out: [], vetoes: {}, bedtime: 22 * 60 + 45});

// ============= PIECES =============

function Poster({id}: {id: string}) {
  return (
    <svg viewBox="0 0 120 178" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.fill)}>
      {POSTERS[id]}
    </svg>
  );
}

function Ticket({movie}: {movie: Movie}) {
  return (
    <div {...stylex.props(s.ticket)}>
      <div {...stylex.props(s.ticketMain)}>
        <Heading level={2} xstyle={shell.section} style={{color: '#2B1B05'}}>
          {movie.name}
        </Heading>
        <p {...stylex.props(shell.body, s.ticketInk)}>
          {clock(START)} to {clock(START + movie.minutes)}
        </p>
        <p {...stylex.props(shell.body, s.ticketInk)}>The couch, seats 1 to 3</p>
      </div>
      <svg width="50" height="78" viewBox="0 0 50 78" aria-hidden="true">
        {[4, 3, 6, 2, 5, 3, 4, 6, 2, 4, 3, 5].map((width, index) => (
          <rect key={index} x="4" y={index * 6.4} width="42" height={width * 0.85} fill="#2B1B05" />
        ))}
      </svg>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFCF5, #14100F)',
  '--color-background-body': 'light-dark(#EFE7DA, #080606)',
  '--color-background-muted': 'light-dark(rgba(70,45,10,.08), rgba(255,255,255,.1))',
  '--color-neutral': 'light-dark(rgba(70,45,10,.1), rgba(255,255,255,.14))',
  '--color-text-secondary': 'light-dark(#655A4C, #B3A99E)',
  '--color-accent': 'light-dark(#7A1D2B, #F2C14E)',
  '--color-text-accent': 'light-dark(#7A1D2B, #F2C14E)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1B05)',
  '--color-accent-muted': 'light-dark(#F6E0DD, #3D3018)',
  '--lounge': 'light-dark(#7A1D2B, #2A0D13)',
  '--fold': 'light-dark(#66141F, #21090E)',
} as unknown as CSSProperties;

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
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  body: {margin: 0, fontSize: '16px', lineHeight: '23px'},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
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
  iconTap: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    opacity: {default: 1, ':disabled': 0.3},
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const rise = stylex.keyframes({
  from: {transform: 'translateY(26px) scale(.94)', opacity: 0},
  to: {transform: 'none', opacity: 1},
});

const s = stylex.create({
  bed: {display: 'flex', alignItems: 'center', gap: '4px'},
  bedText: {minWidth: '92px', textAlign: 'center'},
  bedTime: {display: 'block', fontSize: '17px', lineHeight: '21px', fontWeight: 700},
  bedNote: {display: 'block', lineHeight: '16px'},
  curtain: {
    position: 'relative',
    paddingInline: '18px',
    paddingBlockStart: '18px',
    paddingBlockEnd: '18px',
    color: '#FFFFFF',
    backgroundColor: 'var(--lounge)',
    backgroundImage: 'repeating-linear-gradient(90deg, var(--lounge) 0 16px, var(--fold) 22px 26px, var(--lounge) 34px)',
  },
  ask: {margin: 0, marginBlockEnd: '14px', textAlign: 'center'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px'},
  choice: {display: 'flex', flexDirection: 'column', minWidth: 0},
  poster: {
    display: 'block',
    width: '100%',
    aspectRatio: '120 / 178',
    borderRadius: '10px',
    overflow: 'hidden',
    outlineColor: '#F2C14E',
    boxShadow: '0 10px 24px rgba(20,0,5,.45)',
    transitionProperty: 'transform',
    transitionDuration: '160ms',
    transform: {default: 'none', ':active': 'scale(.97)'},
    animationName: rise,
    animationDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    animationTimingFunction: 'cubic-bezier(.2,.8,.3,1)',
  },
  fill: {display: 'block', width: '100%', height: '100%'},
  about: {
    minHeight: '74px',
    boxSizing: 'border-box',
    margin: 0,
    paddingBlockStart: '12px',
    fontSize: '15px',
    lineHeight: '20px',
    color: '#FFFFFF',
    textWrap: 'pretty',
  },
  runs: {margin: 0, paddingBlockStart: '4px', fontSize: '15px', lineHeight: '20px', fontWeight: 700, color: '#FFFFFF'},
  veto: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    height: '44px',
    marginInlineStart: '-8px',
    paddingInline: '8px',
    borderRadius: '12px',
    alignSelf: 'flex-start',
    fontSize: '15px',
    fontWeight: 600,
    outlineColor: '#F2C14E',
    opacity: {default: 1, ':disabled': 0.5},
  },
  stack: {paddingInline: '18px', paddingBlockStart: '18px', paddingBlockEnd: '24px'},
  stackTitle: {marginBlockEnd: '12px'},
  minis: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: '12px', rowGap: '14px', margin: 0, padding: 0, listStyleType: 'none'},
  mini: {position: 'relative', aspectRatio: '120 / 178', borderRadius: '7px', overflow: 'hidden'},
  miniOut: {opacity: 0.28, filter: 'grayscale(1)'},
  miniUp: {boxShadow: '0 0 0 3px var(--canvas), 0 0 0 6px var(--color-accent)'},
  miniText: {marginBlockStart: '7px', fontSize: '14px', lineHeight: '18px', textAlign: 'center'},
  final: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '22px', minHeight: '100%', boxSizing: 'border-box', paddingBlock: '26px'},
  finalPoster: {width: 'min(76%, 280px)', flexShrink: 0, borderRadius: '12px'},
  dark: {backgroundColor: '#050304', backgroundImage: 'none'},
  glow: {boxShadow: '0 0 90px 24px rgba(246,214,140,.32)'},
  ticket: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: '14px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '16px',
    borderRadius: '10px',
    backgroundColor: '#F2C14E',
  },
  ticketMain: {
    flexGrow: 1,
    minWidth: 0,
    borderInlineEndWidth: '2px',
    borderInlineEndStyle: 'dashed',
    borderInlineEndColor: 'rgba(43,27,5,.45)',
  },
  ticketInk: {color: '#2B1B05'},
  undo: {flexShrink: 0},
  people: {display: 'flex', flexDirection: 'column', gap: '10px'},
  none: {textAlign: 'center', paddingBlock: '60px', paddingInline: '20px'},
});

// ============= PAGE =============

export default function MobileTonightPicker() {
  const [state, setState] = useState(FIRST_STATE);
  const [past, setPast] = useState<State[]>([]);
  const [vetoing, setVetoing] = useState<string>();
  const [isVetoOpen, setIsVetoOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const alive = MOVIES.filter(movie => isIn(movie, state));
  const pair = state.sides.map(id => MOVIES.find(movie => movie.id === id));
  const winner = alive.length === 1 ? alive[0] : undefined;
  const target = MOVIES.find(movie => movie.id === vetoing);

  const go = (next: State) => {
    setPast(list => [...list, state]);
    setState(deal(next));
  };
  const undo = () => {
    const before = past[past.length - 1];
    if (!before) return;
    setState(before);
    setPast(list => list.slice(0, -1));
    setIsDark(false);
  };
  const setBedtime = (by: number) => setState(now => deal({...now, bedtime: now.bedtime + by}));

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <Heading level={1} xstyle={[shell.brand, shell.grow]}>
            {winner ? 'Tonight' : 'Movie night'}
          </Heading>
          <div {...stylex.props(s.bed)}>
            <button type="button" aria-label="Earlier bedtime" disabled={state.bedtime <= 21 * 60 + 45} onClick={() => setBedtime(-15)} {...stylex.props(shell.tap, shell.iconTap)}>
              <Icon icon={MinusIcon} size="sm" />
            </button>
            <span aria-live="polite" {...stylex.props(s.bedText)}>
              <span {...stylex.props(shell.note, s.bedNote)}>Over by</span>
              <span {...stylex.props(s.bedTime, shell.num)}>{clock(state.bedtime)}</span>
            </span>
            <button type="button" aria-label="Later bedtime" disabled={state.bedtime >= 23 * 60} onClick={() => setBedtime(15)} {...stylex.props(shell.tap, shell.iconTap)}>
              <Icon icon={PlusIcon} size="sm" />
            </button>
          </div>
        </header>

        {winner ? (
          <main key="final" {...stylex.props(shell.scroll)}>
            <div {...stylex.props(s.curtain, s.final, isDark && s.dark)}>
              <div {...stylex.props(s.poster, s.finalPoster, isDark && s.glow)}>
                <Poster id={winner.id} />
              </div>
              {!isDark && <Ticket movie={winner} />}
              {!isDark && (
                <p {...stylex.props(s.runs)}>
                  {winner.wantedBy} gets to say “told you so”.
                </p>
              )}
            </div>
          </main>
        ) : (
          <main key="pick" {...stylex.props(shell.scroll)}>
            {alive.length === 0 ? (
              <div {...stylex.props(s.none)}>
                <Heading level={2} xstyle={shell.section}>
                  Nothing is short enough
                </Heading>
                <p {...stylex.props(shell.body)}>Stay up a little later, or undo a veto.</p>
              </div>
            ) : (
              <section {...stylex.props(s.curtain)}>
                <Heading level={2} xstyle={[shell.section, s.ask]} style={{color: '#FFFFFF'}}>
                  Which one?
                </Heading>
                <div {...stylex.props(s.pair)}>
                  {pair.map((movie, side) => {
                    const other = pair[1 - side];
                    return movie && other ? (
                      <div key={movie.id} {...stylex.props(s.choice)}>
                        <button
                          type="button"
                          aria-label={\`Pick \${movie.name}, \${length(movie.minutes)}\`}
                          onClick={() => go({...state, out: [...state.out, other.id]})}
                          {...stylex.props(shell.tap, s.poster)}>
                          <Poster id={movie.id} />
                        </button>
                        <p {...stylex.props(s.about)}>{movie.about}</p>
                        <p {...stylex.props(s.runs, shell.num)}>Ends {clock(START + movie.minutes)}</p>
                        <button
                          type="button"
                          aria-label={\`Veto \${movie.name}\`}
                          disabled={PEOPLE.every(person => state.vetoes[person])}
                          onClick={() => {
                            setVetoing(movie.id);
                            setIsVetoOpen(true);
                          }}
                          {...stylex.props(shell.tap, s.veto)}>
                          <Icon icon={BanIcon} size="sm" color="inherit" />
                          Veto
                        </button>
                      </div>
                    ) : null;
                  })}
                </div>
              </section>
            )}
            <section {...stylex.props(s.stack)}>
              <Heading level={2} xstyle={[shell.section, s.stackTitle]}>
                {alive.length} still in
              </Heading>
              <ul {...stylex.props(s.minis)}>
                {MOVIES.map(movie => {
                  const isLate = START + movie.minutes > state.bedtime;
                  const vetoer = PEOPLE.find(person => state.vetoes[person] === movie.id);
                  const isUp = state.sides.includes(movie.id);
                  return (
                    <li key={movie.id}>
                      <div {...stylex.props(s.mini, !isIn(movie, state) && s.miniOut, isUp && s.miniUp)}>
                        <Poster id={movie.id} />
                      </div>
                      <p {...stylex.props(s.miniText)}>
                        <span {...stylex.props(shell.num)}>
                          {vetoer ? \`\${vetoer} said no\` : isLate ? 'Too long' : length(movie.minutes).replace(' min', '')}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          </main>
        )}

        <footer {...stylex.props(shell.dock)}>
          <Button
            label="Undo"
            variant="secondary"
            width={winner ? '100%' : '132px'}
            isDisabled={past.length === 0}
            icon={<Icon icon={Undo2Icon} size="sm" color="inherit" />}
            xstyle={[shell.cta, !winner && s.undo]}
            onClick={undo}
          />
          {!winner && pair[0] && pair[1] && (
            <Button
              label="Flip a coin"
              variant="primary"
              width="100%"
              icon={<Icon icon={CoinsIcon} size="sm" color="inherit" />}
              xstyle={shell.cta}
              onClick={() => {
                const loser = pair[state.out.length % 2];
                if (loser) go({...state, out: [...state.out, loser.id]});
              }}
            />
          )}
          {winner && (
            <Button
              label={isDark ? 'Lights up' : 'Dim the lights'}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => setIsDark(!isDark)}
            />
          )}
        </footer>
      </div>

      <BottomSheet
        isOpen={isVetoOpen}
        onOpenChange={setIsVetoOpen}
        label="Who is vetoing"
        height="hug"
        padding={5}
        style={{maxWidth: 430}}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              Who’s against {target?.name}?
            </Heading>
            <p {...stylex.props(shell.body)}>Everyone gets one veto tonight.</p>
          </div>
          <div {...stylex.props(s.people)}>
            {PEOPLE.map(person => {
              const used = MOVIES.find(movie => movie.id === state.vetoes[person]);
              return (
                <Button
                  key={person}
                  label={used ? \`\${person} used theirs on \${used.name}\` : person}
                  variant="secondary"
                  width="100%"
                  isDisabled={used != null}
                  xstyle={shell.cta}
                  onClick={() => {
                    if (!target) return;
                    go({...state, out: [...state.out, target.id], vetoes: {...state.vetoes, [person]: target.id}});
                    setIsVetoOpen(false);
                  }}
                />
              );
            })}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};