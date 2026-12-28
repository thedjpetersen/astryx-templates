var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Moonrise: a lock screen whose notifications stay out of the way of the view.
 *
 * Frame: wallpaper with the clock set into it, behind the ridge | notifications
 * piled at the bottom | flashlight and camera.
 *
 * The pile is one card high until you tap it, then it fans out and the clock
 * makes room. Drag a card left to clear it, or use its button; the rest close the
 * gap. Every card is placed from the bottom edge with a transform, so the pile,
 * the fan and the gap all animate from wherever they happen to be.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: dusk in light mode, night in dark mode. Cards are frosted glass
 * with token text on it.
 *
 * Fixture policy: 9:41 on Friday, July 10, with six fixed notifications.
 */

import {useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {CameraIcon, FlashlightIcon, XIcon} from 'lucide-react';

// ============= DATA =============

type App = 'relay' | 'doorstep' | 'tide';
type Item = {id: string; app: App; who: string; text: string; more: string; when: string; actions: string[]};

const APPS: Record<App, {name: string; art: ReactNode}> = {
  relay: {
    name: 'Relay',
    art: (
      <>
        <rect width="38" height="38" rx="10" fill="#5B5BE6" />
        <path d="M9 12Q9 9 12 9H26Q29 9 29 12V21Q29 24 26 24H18L12 29V24Q9 24 9 21Z" fill="#FFFFFF" />
      </>
    ),
  },
  doorstep: {
    name: 'Doorstep',
    art: (
      <>
        <rect width="38" height="38" rx="10" fill="#F08A3C" />
        <path d="M9 15L19 10L29 15V26L19 31L9 26Z" fill="#FFFFFF" />
        <path d="M9 15L19 20L29 15M19 20V31" stroke="#F08A3C" strokeWidth="2.2" fill="none" />
      </>
    ),
  },
  tide: {
    name: 'Tide',
    art: (
      <>
        <rect width="38" height="38" rx="10" fill="#17849B" />
        <path d="M7 17Q13 11 19 17T31 17M7 25Q13 19 19 25T31 25" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" />
      </>
    ),
  },
};

const ITEMS: Item[] = [
  {id: 'maya', app: 'relay', who: 'Maya Chen', text: 'We saved you a spot on the rocks', more: 'We saved you a spot on the rocks. Bring the blue blanket, it is colder than it looks.', when: '9:36', actions: ['On my way', 'Ten minutes']},
  {id: 'tide', app: 'tide', who: 'Low tide at 10:12', text: 'Walkable until 11:40', more: 'Low tide is at 10:12 tonight, 0.4 feet. The causeway is walkable until 11:40.', when: '9:30', actions: ['Remind me at 11:20']},
  {id: 'box', app: 'doorstep', who: 'Your lantern is here', text: 'Your neighbor at 12 has it', more: 'Your lantern was left with the neighbor at number 12. They are home until 10.', when: '9:12', actions: ['Say thanks']},
  {id: 'sam', app: 'relay', who: 'Sam', text: 'Is the thermos in your car?', more: 'Is the thermos in your car? If not I will bring the old one.', when: '8:58', actions: ['Yes, I have it', 'No, bring yours']},
  {id: 'crew', app: 'relay', who: 'Moon crew', text: 'Priya added 4 photos', more: 'Priya added 4 photos from last month. You are asleep in two of them.', when: '8:41', actions: ['Love it']},
  {id: 'late', app: 'doorstep', who: 'Arriving Monday', text: 'Tripod, one package', more: 'Your tripod is arriving Monday between 2 and 6, one package.', when: '7:20', actions: ['Leave it on the porch']},
];

// ============= NOTICE =============

type Note = {id: number; text: string; undo?: () => void};

/** What just happened, with a way back. Sits above the dock and leaves on its own. */
function Notice({note, onClose}: {note: Note | null; onClose: () => void}) {
  const id = note?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div role="status" {...stylex.props(shell.noticeArea)}>
      {note && (
        <div key={note.id} {...stylex.props(shell.notice)}>
          <span {...stylex.props(shell.grow)}>{note.text}</span>
          {note.undo && (
            <button
              type="button"
              onClick={() => {
                note.undo?.();
                onClose();
              }}
              {...stylex.props(shell.tap, shell.undo)}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============= WALLPAPER =============

function Scene() {
  return (
    <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true" {...stylex.props(s.scene)}>
      <defs>
        <linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-hi)" />
          <stop offset="0.45" stopColor="var(--sky-mid)" />
          <stop offset="0.72" stopColor="var(--sky-low)" />
        </linearGradient>
        <linearGradient id="ls-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sea-hi)" />
          <stop offset="1" stopColor="var(--sea-low)" />
        </linearGradient>
        <radialGradient id="ls-glow">
          <stop offset="0" stopColor="#FFEFD0" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFEFD0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="url(#ls-sky)" />
      {[[36, 70], [84, 38], [140, 96], [212, 30], [300, 30], [338, 62], [366, 110], [22, 190], [58, 262], [352, 226], [312, 168], [176, 58]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.2} fill="var(--stars)" />
      ))}
      <circle cx="262" cy="318" r="150" fill="url(#ls-glow)" />
      <circle cx="262" cy="318" r="66" fill="#FFF0D2" />
      <g fill="#EBCFA3" opacity="0.55">
        <circle cx="240" cy="300" r="12" />
        <circle cx="284" cy="290" r="8" />
        <circle cx="272" cy="336" r="16" />
        <circle cx="236" cy="336" r="6" />
      </g>
    </svg>
  );
}

/** In front of the clock, so the ridge covers the feet of the numbers. */
function Ridge() {
  return (
    <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true" {...stylex.props(s.scene)}>
      <path d="M0 356L38 306L58 322L112 200L142 262L164 248L226 344L262 322L318 372L352 350L390 378V470H0Z" fill="var(--ridge-far)" />
      <path d="M112 200L136 249L124 243L114 256L103 238L93 243Z" fill="var(--snow)" />
      <path d="M0 402L60 372L110 398L170 380L250 410L320 392L390 414V470H0Z" fill="var(--ridge-near)" />
      <rect y="440" width="390" height="404" fill="url(#ls-sea)" />
      <g stroke="#FFEFD0" strokeLinecap="round" strokeWidth="3" opacity="0.7">
        <path d="M232 452H292M222 466H304M240 480H284M214 496H310M236 512H290M226 530H300M246 548H280M232 568H294M250 590H276" />
      </g>
      <path d="M0 640Q70 610 130 640T220 700Q250 760 220 844H0Z" fill="var(--shore)" />
      <g fill="var(--figure)">
        <path d="M58 646Q60 622 72 618Q76 616 80 616Q84 616 88 619Q92 616 98 617Q110 621 113 646Z" />
        <circle cx="79" cy="607" r="8.5" />
        <circle cx="96" cy="610" r="7.5" />
        <path d="M71 606Q71 597 79 597T88 606Q90 616 86 621H72Q69 614 71 606Z" />
      </g>
    </svg>
  );
}

// ============= CARD =============

const CLEAR_AT = 96;

function Card({
  item,
  place,
  count,
  isFanned,
  isGone,
  onTap,
  onClear,
}: {
  item: Item;
  place: number;
  count: number;
  isFanned: boolean;
  isGone: boolean;
  onTap: () => void;
  onClear: () => void;
}) {
  const [shift, setShift] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const start = useRef(0);
  const moved = useRef(false);

  const isHidden = !isFanned && place > 2;
  const isArmed = shift < -CLEAR_AT;
  const up = isFanned ? \`calc(var(--step) * \${-(count - 1 - place)})\` : \`\${-(Math.min(2, count - 1) - Math.min(place, 2)) * 11}px\`;
  const scale = isFanned ? 1 : 1 - Math.min(place, 3) * 0.055;
  const across = isGone ? '-120%' : \`\${shift}px\`;

  return (
    <li
      aria-hidden={isGone || (!isFanned && place > 0)}
      inert={isGone || (!isFanned && place > 0)}
      {...stylex.props(s.slot, isDragging && s.still)}
      style={{
        zIndex: 20 - place,
        opacity: isGone || isHidden ? 0 : 1,
        transform: \`translate(\${across}, \${up}) scale(\${scale})\`,
        transitionDelay: isDragging || isGone ? '0ms' : \`\${place * 28}ms\`,
      }}>
      <div
        onPointerDown={event => {
          if (!isFanned) return;
          start.current = event.clientX;
          moved.current = false;
          setIsDragging(true);
        }}
        onPointerMove={event => {
          if (!isDragging) return;
          const by = event.clientX - start.current;
          if (Math.abs(by) > 6 && !moved.current) {
            moved.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (moved.current) setShift(by > 0 ? by * 0.18 : by);
        }}
        onPointerUp={() => {
          setIsDragging(false);
          setShift(0);
          if (isArmed) onClear();
        }}
        onPointerCancel={() => {
          setIsDragging(false);
          setShift(0);
        }}
        {...stylex.props(s.card, isArmed && s.cardArmed)}>
        <button
          type="button"
          aria-label={isFanned ? \`\${APPS[item.app].name}, \${item.who}: \${item.text}\` : \`\${count} notifications, open\`}
          onClick={() => {
            if (!moved.current) onTap();
            moved.current = false;
          }}
          {...stylex.props(shell.tap, s.cardTap)}>
          <svg width="40" height="40" viewBox="0 0 38 38" aria-hidden="true">
            {APPS[item.app].art}
          </svg>
          <span {...stylex.props(shell.grow)}>
            <span {...stylex.props(s.who)}>
              <span {...stylex.props(shell.clip)}>{item.who}</span>
              <span {...stylex.props(s.when)}>{item.when}</span>
            </span>
            <span {...stylex.props(s.text, shell.clip)}>{item.text}</span>
          </span>
        </button>
        {isFanned && (
          <button
            type="button"
            aria-label={\`Clear \${item.who}\`}
            onClick={onClear}
            {...stylex.props(shell.tap, s.clear, isArmed && s.clearArmed)}>
            <Icon icon={XIcon} size="sm" />
          </button>
        )}
      </div>
    </li>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #17152A)',
  '--color-background-body': 'light-dark(#E8E4EF, #08070F)',
  '--color-accent': 'light-dark(#5A4AA8, #C6BBFF)',
  '--color-text-accent': 'light-dark(#5A4AA8, #C6BBFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1240)',
  '--sky-hi': 'light-dark(#5F78C8, #070B26)',
  '--sky-mid': 'light-dark(#B99BD0, #1D1F52)',
  '--sky-low': 'light-dark(#FFBFA6, #54427A)',
  '--stars': 'light-dark(rgba(255,255,255,.45), rgba(255,255,255,.95))',
  '--ridge-far': 'light-dark(#6A5F9E, #1B1C48)',
  '--ridge-near': 'light-dark(#463F78, #11122F)',
  '--snow': 'light-dark(#F3E9F4, #6F6BA8)',
  '--sea-hi': 'light-dark(#B98FB4, #2B2A5C)',
  '--sea-low': 'light-dark(#4C4A8A, #0A0B22)',
  '--shore': 'light-dark(#2F2B5A, #07081A)',
  '--figure': 'light-dark(#1C1838, #03030C)',
  '--glass': 'light-dark(rgba(255,255,255,.82), rgba(38,35,72,.84))',
  '--armed': 'light-dark(#FFE1DE, #5A2230)',
  '--glass-button': 'light-dark(rgba(30,24,64,.42), rgba(255,255,255,.14))',
  '--step': 'min(88px, (100dvh - 272px) / 6)',
  '--notice': 'light-dark(#1F1A3C, #EFECFA)',
  '--notice-text': 'light-dark(#FFFFFF, #17152A)',
} as unknown as CSSProperties;

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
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
  grow: {flexGrow: 1, minWidth: 0},
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
  clip: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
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
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  noticeArea: {position: 'absolute', insetInline: '12px', insetBlockEnd: 'calc(100% + 10px)', zIndex: 5},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 500,
    color: 'var(--notice-text)',
    backgroundColor: 'var(--notice)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1)',
  },
  undo: {
    flexShrink: 0,
    minWidth: '64px',
    height: '44px',
    borderRadius: '12px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 700,
    color: 'inherit',
    textDecorationLine: 'underline',
    textUnderlineOffset: '3px',
  },
});

const s = stylex.create({
  screen: {
    position: 'relative',
    flexGrow: 1,
    overflow: 'hidden',
    color: '#FFFFFF',
  },
  scene: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  clock: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: '64px',
    textAlign: 'center',
    transformOrigin: 'top center',
    transitionProperty: 'transform',
    transitionDuration: {default: '520ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,1.1,.4,1)',
  },
  clockSmall: {transform: 'translateY(-26px) scale(.5)'},
  date: {margin: 0, fontSize: '20px', lineHeight: '26px', fontWeight: 600, color: '#FFFFFF'},
  time: {
    margin: 0,
    fontSize: 'min(38vw, 158px)',
    lineHeight: 0.98,
    fontWeight: 700,
    letterSpacing: '-0.055em',
    color: '#FFFFFF',
    fontVariantNumeric: 'tabular-nums',
  },
  dim: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#0B0920',
    opacity: 0,
    pointerEvents: 'none',
    transitionProperty: 'opacity',
    transitionDuration: '360ms',
  },
  dimOn: {opacity: 0.34},
  pile: {
    position: 'absolute',
    insetInline: '12px',
    insetBlockEnd: '104px',
    height: '80px',
    margin: 0,
    padding: 0,
    listStyleType: 'none',
  },
  slot: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    transformOrigin: 'bottom center',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '480ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.26,1.18,.4,1)',
  },
  still: {transitionDuration: '0ms'},
  card: {
    display: 'flex',
    alignItems: 'center',
    height: '80px',
    borderRadius: '24px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--glass)',
    backdropFilter: 'blur(26px) saturate(1.5)',
    boxShadow: '0 6px 20px rgba(12,8,40,.22)',
    touchAction: 'pan-y',
    userSelect: 'none',
  },
  cardArmed: {backgroundColor: 'var(--armed)'},
  cardTap: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexGrow: 1,
    minWidth: 0,
    height: '100%',
    paddingInline: '14px',
    borderRadius: '24px',
  },
  who: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', fontSize: '16px', lineHeight: '21px', fontWeight: 700},
  when: {flexShrink: 0, fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  text: {display: 'block', fontSize: '15px', lineHeight: '20px'},
  clear: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '44px',
    height: '44px',
    marginInlineEnd: '6px',
    marginInlineStart: '-6px',
    borderRadius: '50%',
    color: 'var(--color-text-secondary)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  clearArmed: {color: '#FFFFFF', backgroundColor: '#D9364A'},
  tools: {
    position: 'absolute',
    insetInline: '12px',
    insetBlockEnd: '104px',
    display: 'flex',
    justifyContent: 'space-between',
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: '240ms',
  },
  toolsOn: {opacity: 1},
  tool: {
    height: '44px',
    paddingInline: '18px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    color: '#FFFFFF',
    backgroundColor: 'var(--glass-button)',
    backdropFilter: 'blur(18px)',
    outlineColor: '#FFFFFF',
  },
  quiet: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: '116px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    fontSize: '17px',
    fontWeight: 600,
  },
  corner: {
    position: 'absolute',
    insetBlockEnd: '30px',
    display: 'grid',
    placeItems: 'center',
    width: '54px',
    height: '54px',
    borderRadius: '50%',
    color: '#FFFFFF',
    backgroundColor: 'var(--glass-button)',
    backdropFilter: 'blur(18px)',
    outlineColor: '#FFFFFF',
  },
  left: {insetInlineStart: '40px'},
  right: {insetInlineEnd: '40px'},
  cornerOn: {color: '#1A1240', backgroundColor: '#FFFFFF'},
  counter: {
    position: 'absolute',
    insetInline: '100px',
    insetBlockEnd: '46px',
    textAlign: 'center',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 600,
    color: '#FFFFFF',
  },
  float: {position: 'absolute', insetInline: 0, insetBlockEnd: '84px', zIndex: 40},
  sheetTop: {display: 'flex', alignItems: 'center', gap: '14px'},
  message: {margin: 0, fontSize: '18px', lineHeight: '26px'},
  answers: {display: 'flex', flexDirection: 'column', gap: '8px'},
});

// ============= PAGE =============

export default function MobileLockscreenStack() {
  const [gone, setGone] = useState<string[]>([]);
  const [isFanned, setIsFanned] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isLit, setIsLit] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const noteId = useRef(0);
  const hush = useCallback(() => setNote(null), []);

  const left = ITEMS.filter(item => !gone.includes(item.id));
  const opened = ITEMS.find(item => item.id === openId);

  const clear = (ids: string[], text: string) => {
    const before = gone;
    const next = [...gone, ...ids];
    setGone(next);
    if (next.length === ITEMS.length) setIsFanned(false);
    setNote({id: ++noteId.current, text, undo: () => setGone(before)});
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(s.screen)}>
          <Scene />
          <div {...stylex.props(s.clock, isFanned && s.clockSmall)}>
            <p {...stylex.props(s.date)}>Friday, July 10</p>
            <Heading level={1} xstyle={s.time} style={{color: '#FFFFFF'}}>
              9:41
            </Heading>
          </div>
          <Ridge />
          <div aria-hidden="true" {...stylex.props(s.dim, isFanned && s.dimOn)} />

          <div
            inert={!isFanned}
            {...stylex.props(s.tools, isFanned && s.toolsOn)}
            style={{transform: \`translateY(calc(var(--step) * \${-left.length} - 6px))\`}}>
            <button type="button" onClick={() => setIsFanned(false)} {...stylex.props(shell.tap, s.tool)}>
              Show less
            </button>
            <button
              type="button"
              onClick={() =>
                clear(
                  left.map(item => item.id),
                  \`\${left.length} cleared. Enjoy the moon.\`,
                )
              }
              {...stylex.props(shell.tap, s.tool)}>
              Clear all
            </button>
          </div>

          <ul aria-label="Notifications" {...stylex.props(s.pile)}>
            {ITEMS.map(item => {
              const isGone = gone.includes(item.id);
              const place = ITEMS.filter(each => !gone.includes(each.id) || each.id === item.id).indexOf(item);
              return (
                <Card
                  key={item.id}
                  item={item}
                  place={place}
                  count={Math.max(1, left.length)}
                  isFanned={isFanned}
                  isGone={isGone}
                  onTap={() => {
                    hush();
                    if (isFanned || left.length === 1) setOpenId(item.id);
                    else setIsFanned(true);
                  }}
                  onClear={() => clear([item.id], \`\${item.who} cleared.\`)}
                />
              );
            })}
          </ul>

          {left.length === 0 && !note && (
            <div {...stylex.props(s.quiet)}>
              All quiet
              <button type="button" onClick={() => setGone([])} {...stylex.props(shell.tap, s.tool)}>
                Bring them back
              </button>
            </div>
          )}

          <button
            type="button"
            aria-pressed={isLit}
            aria-label="Flashlight"
            onClick={() => setIsLit(!isLit)}
            {...stylex.props(shell.tap, s.corner, s.left, isLit && s.cornerOn)}>
            <Icon icon={FlashlightIcon} size="lg" />
          </button>
          <span aria-live="polite" {...stylex.props(s.counter)}>
            {left.length > 1 && !isFanned ? \`\${left.length} notifications\` : ''}
          </span>
          <button
            type="button"
            aria-label="Camera"
            onClick={() => setNote({id: ++noteId.current, text: 'Unlock to use the camera.'})}
            {...stylex.props(shell.tap, s.corner, s.right)}>
            <Icon icon={CameraIcon} size="lg" />
          </button>
          <div {...stylex.props(s.float)}>
            <Notice note={note} onClose={hush} />
          </div>
        </main>
      </div>

      <BottomSheet
        isOpen={opened !== undefined}
        onOpenChange={isOpen => !isOpen && setOpenId(null)}
        label="Notification"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        {opened && (
          <div {...stylex.props(shell.sheetBody)}>
            <div {...stylex.props(s.sheetTop)}>
              <svg width="48" height="48" viewBox="0 0 38 38" aria-hidden="true">
                {APPS[opened.app].art}
              </svg>
              <div>
                <Heading level={2} xstyle={shell.section}>
                  {opened.who}
                </Heading>
                <p {...stylex.props(shell.note)}>
                  {APPS[opened.app].name}, {opened.when} PM
                </p>
              </div>
            </div>
            <p {...stylex.props(s.message)}>{opened.more}</p>
            <div {...stylex.props(s.answers)}>
              {opened.actions.map((action, i) => (
                <Button
                  key={action}
                  label={action}
                  variant={i === 0 ? 'primary' : 'secondary'}
                  width="100%"
                  xstyle={shell.cta}
                  onClick={() => {
                    setOpenId(null);
                    clear([opened.id], opened.app === 'relay' ? \`Sent "\${action}" to \${opened.who}.\` : 'Done.');
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};