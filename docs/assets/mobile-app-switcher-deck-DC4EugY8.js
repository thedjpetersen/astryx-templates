var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * App Switcher Deck: everything open on the phone, as a deck you move with your
 * thumb.
 *
 * Frame: wallpaper | the deck, each card a whole app screen at two thirds size |
 * two plain buttons at the bottom for the card in front.
 *
 * Each card is the app at full phone size, scaled down, so opening one is the
 * same element growing to fill the screen. Drag sideways to move, up to close,
 * tap to open. The home bar brings an app back into the deck. With nothing open
 * the home screen takes over and its icons start apps again.
 *
 * Responsive contract: one 430px phone at every width, full height. Cards are
 * measured from the phone, so nothing here is tied to a screen size.
 *
 * Color policy: the wallpaper and the six apps have their own colors, each with a
 * light and a dark cut. Everything else is tokens.
 *
 * Fixture policy: fixed screens, drawn in SVG. No clock is read.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#F7E3D0, #101426)',
  '--color-background-body': 'light-dark(#ECE7E2, #07090F)',
  '--sky-top': 'light-dark(#BFD6E8, #0D1330)',
  '--sky-low': 'light-dark(#F9DEC4, #3A2D55)',
  '--sun': 'light-dark(#FFF3DC, #E9D9FF)',
  '--dune-1': 'light-dark(#EDB993, #44335F)',
  '--dune-2': 'light-dark(#D98F70, #31264C)',
  '--dune-3': 'light-dark(#B0625A, #211B39)',
  '--dune-4': 'light-dark(#7B4252, #151229)',
  '--screen': 'light-dark(#FFFFFF, #17181C)',
  '--soft': 'light-dark(#F2F2F5, #26272D)',
  '--ledger': 'light-dark(#0F6B4F, #59D3A5)',
  '--waypoint': 'light-dark(#2767D8, #7FAEFF)',
  '--perch': 'light-dark(#C2456B, #FF93B3)',
  '--pantry': 'light-dark(#B4540D, #FFAB66)',
  '--trellis': 'light-dark(#6B45C6, #BBA0FF)',
  '--on-app': 'light-dark(#FFFFFF, #15161A)',
  '--map-land': 'light-dark(#EEF0E8, #20242A)',
  '--map-park': 'light-dark(#CBE3BC, #2C4232)',
  '--map-water': 'light-dark(#B7D9F0, #1F3A52)',
  '--map-road': 'light-dark(#FFFFFF, #3A4049)',
  '--air-top': 'light-dark(#4C9BE8, #14233F)',
  '--air-low': 'light-dark(#BFE0F7, #3B4E7A)',
} as CSSProperties;

const GLASS: CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--color-background-surface) 78%, transparent)',
  backdropFilter: 'blur(20px)',
  color: 'var(--color-text-primary)',
};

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
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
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
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
  undo: {
    position: 'absolute',
    insetInline: '16px',
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '26px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
  },
  undoButton: {
    minHeight: '44px',
    paddingInline: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
});

const s = stylex.create({
  stage: {position: 'absolute', inset: 0, overflow: 'hidden'},
  wallpaper: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  deck: {
    position: 'absolute',
    inset: 0,
    touchAction: 'none',
    cursor: {default: 'grab', ':active': 'grabbing'},
    perspective: '1400px',
  },
  slot: {
    position: 'absolute',
    top: 0,
    left: 0,
    transformOrigin: '50% 50%',
    willChange: 'transform',
  },
  settle: {
    transitionProperty: 'transform, opacity',
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.3, 1)',
    transitionDuration: {default: '460ms', '@media (prefers-reduced-motion: reduce)': '1ms'},
  },
  card: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--screen)',
    color: 'var(--color-text-primary)',
    boxShadow: '0 30px 70px rgba(20, 8, 24, 0.34), 0 2px 8px rgba(20, 8, 24, 0.18)',
    transitionProperty: 'border-radius',
    transitionDuration: '300ms',
    cursor: 'inherit',
    userSelect: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '6px'},
  },
  label: {
    position: 'absolute',
    bottom: '100%',
    left: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    paddingBlockEnd: '18px',
    fontSize: '26px',
    lineHeight: '34px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  labelName: {transition: 'opacity 160ms'},
  bottom: {
    position: 'absolute',
    insetInline: '20px',
    bottom: 'max(20px, env(safe-area-inset-bottom))',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
  },
  glass: {
    height: '50px',
    fontSize: '16px',
    fontWeight: 600,
  },
  homeBar: {
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    zIndex: 60,
    display: 'grid',
    placeItems: 'end center',
    height: '44px',
    paddingBlockEnd: '9px',
    touchAction: 'none',
  },
  homeLine: {
    display: 'block',
    width: '138px',
    height: '5px',
    borderRadius: '3px',
    backgroundColor: 'var(--color-text-primary)',
  },
  home: {position: 'absolute', insetInline: '26px', top: '18%'},
  icons: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    rowGap: '28px',
    marginBlockStart: '36px',
  },
  icon: {
    display: 'grid',
    justifyItems: 'center',
    gap: '8px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 600,
    borderRadius: '18px',
  },
  // Inside the apps
  app: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    paddingInline: '24px',
    paddingBlockStart: '30px',
    fontSize: '16px',
    lineHeight: '22px',
  },
  appTitle: {fontSize: '30px', lineHeight: '36px', fontWeight: 700, letterSpacing: '-0.02em'},
  figure: {
    fontSize: '46px',
    lineHeight: '54px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  line: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    minHeight: '66px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  blob: {
    display: 'grid',
    placeItems: 'center',
    width: '42px',
    height: '42px',
    flexShrink: 0,
    borderRadius: '13px',
    backgroundColor: 'var(--soft)',
    fontWeight: 700,
  },
  bubble: {
    maxWidth: '78%',
    paddingInline: '18px',
    paddingBlock: '12px',
    borderRadius: '24px',
    fontSize: '18px',
    lineHeight: '25px',
    backgroundColor: 'var(--soft)',
    alignSelf: 'flex-start',
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: 'var(--perch)',
    color: 'var(--on-app)',
  },
  slotRow: {
    display: 'grid',
    gridTemplateColumns: '58px 1fr',
    minHeight: '76px',
    color: 'var(--color-text-secondary)',
    fontSize: '15px',
  },
  slotBody: {
    position: 'relative',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  event: {
    position: 'absolute',
    insetInline: 0,
    top: '3px',
    zIndex: 1,
    paddingInline: '14px',
    paddingBlock: '10px',
    borderRadius: '14px',
    color: 'var(--color-text-primary)',
    fontSize: '17px',
    fontWeight: 600,
  },
});

// ============= APPS =============

type AppId = 'pantry' | 'perch' | 'trellis' | 'waypoint' | 'skylark' | 'ledger';

/** Six marks drawn on the same 24 grid. */
const MARKS: Record<AppId, ReactNode> = {
  ledger: <path d="M4 17l5-6 4 3 7-9" />,
  waypoint: <path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.800 12 21 12 21zM12 11.500v-3" />,
  perch: <path d="M4 6h16v11H11l-5 4v-4H4z" />,
  pantry: <path d="M3 11h18a9 9 0 01-18 0zM8 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4" />,
  trellis: <path d="M4 5h16v15H4zM4 10h16M10 10v10" />,
  skylark: <path d="M12 7a5 5 0 100 10 5 5 0 000-10zM12 2v1M12 21v1M2 12h1M21 12h1" />,
};

function AppIcon({id, size}: {id: AppId; size: number}) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        borderRadius: size * 0.26,
        backgroundColor: id === 'skylark' ? 'var(--air-top)' : \`var(--\${id})\`,
        color: id === 'skylark' ? '#FFFFFF' : 'var(--on-app)',
        boxShadow: 'var(--shadow-low)',
      }}>
      <svg
        viewBox="0 0 24 24"
        width={size * 0.58}
        height={size * 0.58}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round">
        {MARKS[id]}
      </svg>
    </span>
  );
}

function Ledger() {
  return (
    <div {...stylex.props(s.app)}>
      <span {...stylex.props(shell.note)} style={{fontSize: 17}}>
        Checking
      </span>
      <span {...stylex.props(s.figure)}>$4,286.31</span>
      <svg viewBox="0 0 340 150" style={{display: 'block', marginBlock: '18px 14px'}}>
        <path
          d="M0 112C34 96 50 124 84 108S132 62 164 74 210 110 244 78 300 26 340 34V150H0Z"
          fill="var(--ledger)"
          opacity="0.13"
        />
        <path
          d="M0 112C34 96 50 124 84 108S132 62 164 74 210 110 244 78 300 26 340 34"
          fill="none"
          stroke="var(--ledger)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      {[
        ['Paycheck', 'Today', '+$2,140.00'],
        ['Fern & Rye', 'Today', '$18.40'],
        ['City Transit', 'Yesterday', '$2.90'],
        ['Halewood Homes', 'July 1', '$1,250.00'],
        ['Maple Books', 'June 30', '$31.25'],
        ['Orchard Market', 'June 29', '$64.18'],
        ['Pine Pharmacy', 'June 28', '$12.60'],
        ['Bea Sandoval', 'June 27', '+$40.00'],
      ].map(([name, when, amount]) => (
        <div key={name} {...stylex.props(s.line)}>
          <span {...stylex.props(s.blob)} style={{color: 'var(--ledger)'}}>
            {name[0]}
          </span>
          <span {...stylex.props(shell.grow)}>
            <strong style={{fontWeight: 600, fontSize: 17}}>{name}</strong>
            <span {...stylex.props(shell.note)} style={{display: 'block'}}>
              {when}
            </span>
          </span>
          <span {...stylex.props(shell.num)} style={{fontWeight: 600, fontSize: 17}}>
            {amount}
          </span>
        </div>
      ))}
    </div>
  );
}

function Waypoint() {
  return (
    <div style={{position: 'relative', height: '100%'}}>
      <svg
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
        <rect width="390" height="844" fill="var(--map-land)" />
        <path
          d="M250 -10C230 120 330 190 300 320S400 470 380 640L400 860H470V-10Z"
          fill="var(--map-water)"
        />
        <path
          d="M20 92L156 70L176 214L40 236Z M52 470L190 440L214 566L78 598Z"
          fill="var(--map-park)"
        />
        <g fill="none" stroke="var(--map-road)" strokeLinecap="round">
          <path strokeWidth="13" d="M-10 340L300 268M110 -10L236 860M-10 640L330 548" />
          <path
            strokeWidth="6"
            d="M-10 150L270 96M-10 440L320 366M30 -10L148 860M190 -10L300 660M-10 740L390 660"
          />
        </g>
        <path
          d="M176 664L164 592L214 578L172 300L268 276L250 180"
          fill="none"
          stroke="var(--waypoint)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="176" cy="664" r="22" fill="var(--waypoint)" opacity="0.22" />
        <circle cx="176" cy="664" r="11" fill="var(--waypoint)" stroke="#FFFFFF" strokeWidth="4" />
        <path
          d="M250 184c-15-17-24-28-24-42a24 24 0 0148 0c0 14-9 25-24 42z"
          fill="var(--waypoint)"
        />
        <circle cx="250" cy="142" r="9" fill="#FFFFFF" />
      </svg>
      <div
        style={{
          position: 'absolute',
          insetInline: 16,
          top: 26,
          padding: '18px 20px',
          borderRadius: 24,
          backgroundColor: 'var(--waypoint)',
          color: 'var(--on-app)',
        }}>
        <div {...stylex.props(s.appTitle)}>Left on Alder</div>
        <div style={{fontSize: 18}}>in 400 feet</div>
      </div>
      <div
        style={{
          position: 'absolute',
          insetInline: 16,
          bottom: 44,
          padding: '18px 20px',
          borderRadius: 24,
          backgroundColor: 'var(--screen)',
          boxShadow: 'var(--shadow-high)',
        }}>
        <div {...stylex.props(s.appTitle)}>14 min</div>
        <div {...stylex.props(shell.note)} style={{fontSize: 17}}>
          4.2 miles, home by 6:05
        </div>
      </div>
    </div>
  );
}

function Perch() {
  const chat: [string, boolean][] = [
    ['Are we still on for the lake tomorrow?', false],
    ['Yes! I have the boat until four', true],
    ['Perfect. I’ll bring sandwiches', false],
    ['The ones with the pickles?', true],
    ['Is there any other kind', false],
    ['Leaving at nine. Don’t forget the dog’s vest', true],
  ];
  return (
    <div {...stylex.props(s.app)} style={{gap: 10}}>
      <div {...stylex.props(shell.row)} style={{marginBlockEnd: 14}}>
        <span
          {...stylex.props(s.blob)}
          style={{borderRadius: 21, color: 'var(--on-app)', backgroundColor: 'var(--perch)'}}>
          N
        </span>
        <span {...stylex.props(s.appTitle)}>Noor</span>
      </div>
      {chat.map(([text, isMine]) => (
        <span key={text} {...stylex.props(s.bubble, isMine && s.bubbleMine)}>
          {text}
        </span>
      ))}
      <span {...stylex.props(shell.note)} style={{alignSelf: 'flex-end'}}>
        Read 5:12
      </span>
      <span
        style={{
          marginBlock: 'auto 48px',
          padding: '14px 20px',
          borderRadius: 27,
          border: '1.5px solid var(--color-border-emphasized)',
          color: 'var(--color-text-secondary)',
          fontSize: 18,
        }}>
        Message Noor
      </span>
    </div>
  );
}

function Pantry() {
  return (
    <div>
      <svg viewBox="0 0 390 300" style={{display: 'block', width: '100%'}}>
        <rect width="390" height="300" fill="var(--pantry)" opacity="0.2" />
        <ellipse cx="195" cy="262" rx="126" ry="14" fill="#000" opacity="0.12" />
        <path d="M66 140H324C322 212 270 262 195 262S68 212 66 140Z" fill="var(--pantry)" />
        <ellipse cx="195" cy="140" rx="129" ry="37" fill="#F6D9A4" />
        <ellipse cx="195" cy="142" rx="113" ry="29" fill="#D9812F" />
        <path
          d="M108 142q22-16 44 0t44 0 44 0 40-2M124 156q22-14 44 0t44 0 48-2M132 130q22-12 44 0t44 0 30-2"
          fill="none"
          stroke="#FBE7B8"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <ellipse cx="240" cy="134" rx="25" ry="14" fill="#FFF8E8" />
        <circle cx="241" cy="133" r="8" fill="#F2A21B" />
        <path
          d="M144 122l16 7M152 114l12 12M172 150l14-4"
          stroke="#4E8B3A"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M150 82c-12-16 12-22 0-40M196 76c-12-16 12-22 0-40M242 82c-12-16 12-22 0-40"
          fill="none"
          stroke="var(--pantry)"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.5"
        />
      </svg>
      <div {...stylex.props(s.app)}>
        <span {...stylex.props(s.appTitle)}>Tuesday noodles</span>
        <span {...stylex.props(shell.note)} style={{fontSize: 17, marginBlock: '4px 12px'}}>
          25 minutes, for two
        </span>
        {[
          '200 g wheat noodles',
          '2 eggs, soft boiled',
          '1 tbsp chili oil',
          'Spring onion, a lot',
        ].map((name, i) => (
          <div key={name} {...stylex.props(s.line)} style={{minHeight: 58, fontSize: 18}}>
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 8,
                border: '2px solid var(--pantry)',
                backgroundColor: i < 2 ? 'var(--pantry)' : 'transparent',
              }}
            />
            {name}
          </div>
        ))}
      </div>
    </div>
  );
}

function Trellis() {
  const events: [number, string, string, number, string][] = [
    [0, 'Dentist', '9:00, Dr. Osei', 66, 'var(--perch)'],
    [2, 'Lunch with Bea', '11:00, Fern & Rye', 100, 'var(--trellis)'],
    [4, 'Design review', '1:00, room 4', 66, 'var(--waypoint)'],
    [6, 'Swim', '3:00, lane 2', 66, 'var(--ledger)'],
  ];
  return (
    <div {...stylex.props(s.app)}>
      <span {...stylex.props(s.appTitle)}>Wednesday</span>
      <span {...stylex.props(shell.note)} style={{fontSize: 17, marginBlockEnd: 18}}>
        July 8, four things
      </span>
      {[9, 10, 11, 12, 1, 2, 3, 4, 5].map((hour, i) => {
        const event = events.find(([at]) => at === i);
        return (
          <div key={hour} {...stylex.props(s.slotRow)}>
            <span>{hour}:00</span>
            <div {...stylex.props(s.slotBody)}>
              {event && (
                <div
                  {...stylex.props(s.event)}
                  style={{
                    height: event[3],
                    backgroundColor: \`color-mix(in oklab, \${event[4]} 24%, var(--screen))\`,
                  }}>
                  {event[1]}
                  <span {...stylex.props(shell.note)} style={{display: 'block', fontWeight: 400}}>
                    {event[2]}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Skylark() {
  return (
    <div
      {...stylex.props(s.app)}
      style={{
        color: '#FFFFFF',
        background: 'linear-gradient(var(--air-top), var(--air-low))',
        position: 'relative',
      }}>
      <span {...stylex.props(s.appTitle)}>Barrow Bay</span>
      <span style={{fontSize: 120, lineHeight: '128px', fontWeight: 300, letterSpacing: '-0.05em'}}>
        72°
      </span>
      <span style={{fontSize: 20, lineHeight: '28px', fontWeight: 600}}>Clear until tomorrow</span>
      <svg
        viewBox="0 0 342 200"
        style={{display: 'block', marginBlockStart: 40, overflow: 'visible'}}>
        <path
          d="M0 160Q171 -80 342 160"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.4"
          strokeWidth="3"
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
        <path d="M-24 160H366" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2" />
        <circle cx="236" cy="57" r="40" fill="#FFE8A3" opacity="0.28" />
        <circle cx="236" cy="57" r="23" fill="#FFE8A3" />
        <text x="0" y="190" fill="#FFFFFF" fontSize="16" fontWeight="600">
          5:38
        </text>
        <text x="342" y="190" fill="#FFFFFF" fontSize="16" fontWeight="600" textAnchor="end">
          8:21
        </text>
      </svg>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          marginBlockStart: 44,
          textAlign: 'center',
          fontSize: 17,
        }}>
        {[
          ['Now', 72],
          ['5 PM', 71],
          ['6 PM', 69],
          ['7 PM', 66],
          ['8 PM', 63],
        ].map(([when, degrees]) => (
          <span key={when}>
            {when}
            <strong style={{display: 'block', fontSize: 22, lineHeight: '34px'}}>{degrees}°</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

const APPS: Record<AppId, {name: string; screen: () => ReactNode}> = {
  trellis: {name: 'Trellis', screen: Trellis},
  pantry: {name: 'Pantry', screen: Pantry},
  skylark: {name: 'Skylark', screen: Skylark},
  perch: {name: 'Perch', screen: Perch},
  waypoint: {name: 'Waypoint', screen: Waypoint},
  ledger: {name: 'Ledger', screen: Ledger},
};
const ALL = Object.keys(APPS) as AppId[];

function Wallpaper() {
  return (
    <svg
      viewBox="0 0 430 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      {...stylex.props(s.wallpaper)}>
      <defs>
        <linearGradient id="slate-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top)" />
          <stop offset="0.72" stopColor="var(--sky-low)" />
        </linearGradient>
      </defs>
      <rect width="430" height="900" fill="url(#slate-sky)" />
      <circle cx="318" cy="566" r="58" fill="var(--sun)" />
      <path d="M0 560C90 500 170 520 250 566S380 590 430 540V900H0Z" fill="var(--dune-1)" />
      <path d="M0 640C120 690 190 590 300 600S400 660 430 650V900H0Z" fill="var(--dune-2)" />
      <path d="M0 720C60 680 150 700 220 744S350 780 430 716V900H0Z" fill="var(--dune-3)" />
      <path d="M0 822C110 772 180 850 280 834S390 800 430 812V900H0Z" fill="var(--dune-4)" />
    </svg>
  );
}

// ============= DECK =============

/** What just happened, with one way back. Leaves by itself after six seconds. */
function UndoBar({
  notice,
  bottom,
  onUndo,
  onDone,
}: {
  notice: {id: number; text: string} | null;
  bottom: number;
  onUndo: () => void;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => done.current(), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <div role="status">
      {notice && (
        <div {...stylex.props(shell.undo)} style={{bottom}}>
          <span {...stylex.props(shell.grow)}>{notice.text}</span>
          <button type="button" onClick={onUndo} {...stylex.props(shell.tap, shell.undoButton)}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

const SIZE = 0.68;

/** Where a card sits when it is \`d\` places away from the front. */
function placeOf(d: number, width: number): {x: number; scale: number; turn: number} {
  const front = width * 0.055;
  if (d >= 0) return {x: front + d * width * 0.78, scale: SIZE, turn: 0};
  const back = -d;
  return {
    x: front - width * 0.27 * (1 - Math.pow(0.5, back)) * 1.5,
    scale: SIZE * (1 - 0.055 * Math.min(back, 3)),
    turn: 7 * Math.min(1, back),
  };
}

export default function MobileAppSwitcherDeck() {
  const [open, setOpen] = useState<AppId[]>(ALL);
  const [position, setPosition] = useState(ALL.length - 1);
  const [full, setFull] = useState<AppId | null>(null);
  const [lift, setLift] = useState<{id: AppId; y: number} | null>(null);
  const [leaving, setLeaving] = useState<AppId | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<{id: number; text: string; back: AppId[]} | null>(null);
  const [size, setSize] = useState({width: 390, height: 844});
  const phone = useRef<HTMLDivElement>(null);
  const press = useRef<{
    x: number;
    y: number;
    from: number;
    id: AppId | null;
    axis: 'x' | 'y' | null;
    last: number;
    speed: number;
  } | null>(null);

  useEffect(() => {
    const element = phone.current!;
    const watch = new ResizeObserver(() =>
      setSize({width: element.clientWidth, height: element.clientHeight}),
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  const last = open.length - 1;
  const clamp = (value: number) => Math.min(last, Math.max(0, value));
  const front = open[Math.round(clamp(position))] as AppId | undefined;

  const close = (id: AppId) => {
    if (leaving) return;
    setLeaving(id);
    setLift(null);
    window.setTimeout(() => {
      setOpen(all => all.filter(each => each !== id));
      setPosition(at => {
        const index = open.indexOf(id);
        return Math.max(0, Math.min(open.length - 2, index < at ? at - 1 : at));
      });
      setLeaving(null);
      setNotice(before => ({
        id: (before?.id ?? 0) + 1,
        text: \`\${APPS[id].name} closed\`,
        back: open,
      }));
    }, 240);
  };
  const show = (id: AppId) => {
    setPosition(open.indexOf(id));
    setFull(id);
    setNotice(null);
  };
  const start = (id: AppId) => {
    setOpen([id]);
    setPosition(0);
    setNotice(null);
    setFull(id);
  };

  const down = (event: PointerEvent<HTMLElement>) => {
    if (full) return;
    const card = (event.target as Element).closest<HTMLElement>('[data-app]');
    press.current = {
      x: event.clientX,
      y: event.clientY,
      from: position,
      id: (card?.dataset.app as AppId | undefined) ?? null,
      axis: null,
      last: event.clientX,
      speed: 0,
    };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const held = press.current;
    if (!held) return;
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    if (held.axis === null) {
      if (Math.hypot(dx, dy) < 8) return;
      held.axis = Math.abs(dx) > Math.abs(dy) || !held.id ? 'x' : 'y';
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsDragging(true);
    }
    if (held.axis === 'x') {
      held.speed = held.speed * 0.6 + (event.clientX - held.last) * 0.4;
      held.last = event.clientX;
      const next = held.from - dx / (size.width * 0.52);
      const past = next < 0 ? next * 0.3 : next > last ? last + (next - last) * 0.3 : next;
      setPosition(past);
    } else {
      setLift({id: held.id!, y: dy < 0 ? dy : dy * 0.2});
    }
  };
  const up = () => {
    const held = press.current;
    press.current = null;
    setIsDragging(false);
    if (!held) return;
    if (held.axis === null) {
      if (held.id) show(held.id);
      return;
    }
    if (held.axis === 'x') setPosition(at => clamp(Math.round(at - held.speed * 0.06)));
    else if (lift && lift.y < -size.height * 0.14) close(lift.id);
    else setLift(null);
  };
  const key = (event: KeyboardEvent<HTMLElement>) => {
    if (full) {
      if (event.key === 'Escape') setFull(null);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const next = clamp(Math.round(position) + (event.key === 'ArrowLeft' ? -1 : 1));
      setPosition(next);
      phone.current?.querySelector<HTMLElement>(\`[data-app="\${open[next]}"]\`)?.focus();
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && front) {
      event.preventDefault();
      close(front);
    }
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div ref={phone} {...stylex.props(shell.phone)}>
        <main {...stylex.props(s.stage)}>
          <h1 {...stylex.props(shell.srOnly)}>Open apps</h1>
          <Wallpaper />

          {open.length === 0 && (
            <div {...stylex.props(s.home)}>
              <Heading level={2} xstyle={shell.title}>
                Nothing is open
              </Heading>
              <div {...stylex.props(s.icons)}>
                {ALL.map(id => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => start(id)}
                    {...stylex.props(shell.tap, s.icon)}>
                    <AppIcon id={id} size={66} />
                    {APPS[id].name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            role="group"
            aria-label="Open apps, newest last"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key}
            onWheel={event => {
              if (full || open.length === 0) return;
              const by =
                Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
              setPosition(at => clamp(at + by / 420));
            }}
            {...stylex.props(s.deck)}
            style={open.length === 0 ? {pointerEvents: 'none'} : undefined}>
            {open.map((id, i) => {
              const d = i - position;
              const isFull = full === id;
              const {x, scale, turn} = placeOf(d, size.width);
              const rise =
                leaving === id ? -size.height : lift?.id === id ? lift.y : -size.height * 0.012;
              const Screen = APPS[id].screen;
              const isMoving = isDragging && !isFull;
              return (
                <div
                  key={id}
                  {...stylex.props(s.slot, !isMoving && s.settle)}
                  style={{
                    width: size.width,
                    height: size.height,
                    zIndex: isFull ? 50 : i,
                    opacity: full && !isFull ? 0 : d < -3.4 ? 0 : 1,
                    transform: isFull
                      ? 'translate3d(0px, 0px, 0) scale(1) rotateY(0deg)'
                      : \`translate3d(\${x}px, \${rise}px, 0) scale(\${scale}) rotateY(\${turn}deg)\`,
                  }}>
                  <span {...stylex.props(s.label)} style={{opacity: isFull ? 0 : 1}}>
                    <AppIcon id={id} size={44} />
                    <span
                      {...stylex.props(s.labelName)}
                      style={{opacity: Math.max(0, Math.min(1, 1 + d * 2.4))}}>
                      {APPS[id].name}
                    </span>
                  </span>
                  <div
                    role="button"
                    data-app={id}
                    tabIndex={isFull ? -1 : i === Math.round(clamp(position)) ? 0 : -1}
                    aria-label={\`Open \${APPS[id].name}\`}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        show(id);
                      }
                    }}
                    {...stylex.props(shell.tap, s.card)}
                    style={{borderRadius: isFull ? 0 : 52}}>
                    <Screen />
                  </div>
                </div>
              );
            })}
          </div>

          {open.length > 0 && !full && (
            <div {...stylex.props(s.bottom)}>
              <Button
                label={front ? \`Close \${APPS[front].name}\` : 'Close'}
                variant="secondary"
                xstyle={s.glass}
                style={GLASS}
                onClick={() => front && close(front)}
              />
              <Button
                label={\`Close all \${open.length}\`}
                variant="secondary"
                xstyle={s.glass}
                style={GLASS}
                onClick={() => {
                  setNotice(before => ({
                    id: (before?.id ?? 0) + 1,
                    text: \`\${open.length} \${open.length === 1 ? 'app' : 'apps'} closed\`,
                    back: open,
                  }));
                  setOpen([]);
                }}
              />
            </div>
          )}

          {full && (
            <button
              type="button"
              aria-label="Back to open apps"
              onClick={() => setFull(null)}
              onPointerMove={event => {
                if (event.buttons > 0 && event.movementY < -4) setFull(null);
              }}
              {...stylex.props(shell.tap, s.homeBar)}>
              <span {...stylex.props(s.homeLine)} />
            </button>
          )}
        </main>
        <UndoBar
          notice={notice}
          bottom={86}
          onUndo={() => {
            if (!notice) return;
            const lost = notice.back.findIndex(id => !open.includes(id));
            setOpen(notice.back);
            setPosition(open.length === 0 ? notice.back.length - 1 : lost);
            setNotice(null);
          }}
          onDone={() => setNotice(null)}
        />
      </div>
    </div>
  );
}
`;export{e as default};