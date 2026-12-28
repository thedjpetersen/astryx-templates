var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Live activity: one small black shape at the top of the phone that follows a
 * delivery from twelve minutes out to the front door.
 *
 * Frame: status bar with the island in it | a home screen that steps back when the
 * island opens | a panel that plays the delivery or drags it to any minute.
 *
 * One value, the minutes left, decides what the island says. It opens by itself
 * when the courier is two minutes away and folds up when the bags arrive. Tapping
 * opens and folds it. The shape is always the same element, so it stretches
 * between sizes and never swaps.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: the island is black in both schemes, as hardware is. The home
 * screen is morning in light mode and night in dark mode. The panel uses tokens.
 *
 * Fixture policy: one fixed order at 9:41. No clock is read.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {
  BookOpenIcon,
  CameraIcon,
  CheckIcon,
  CloudSunIcon,
  MailIcon,
  MapIcon,
  MessageCircleIcon,
  MusicIcon,
  PauseIcon,
  PhoneIcon,
  PlayIcon,
  RotateCcwIcon,
  StarIcon,
  WalletIcon,
} from 'lucide-react';

// ============= DATA =============

const START = 12;
const NEAR = 2;
const STEP_MS = 1100;
const REPLIES = ['Side door, please', 'Leave them there', 'Coming down'];

const APPS: {name: string; icon: typeof CameraIcon; from: string; to: string}[] = [
  {name: 'Camera', icon: CameraIcon, from: '#5C6470', to: '#2A2F38'},
  {name: 'Maps', icon: MapIcon, from: '#5CC98B', to: '#1F8F5F'},
  {name: 'Music', icon: MusicIcon, from: '#FF7A9A', to: '#E0355F'},
  {name: 'Weather', icon: CloudSunIcon, from: '#6FB8FF', to: '#2C78E0'},
  {name: 'Mail', icon: MailIcon, from: '#7C9BFF', to: '#3E55D8'},
  {name: 'Books', icon: BookOpenIcon, from: '#FFB45C', to: '#E57A17'},
  {name: 'Wallet', icon: WalletIcon, from: '#4A4F5C', to: '#1B1E26'},
  {name: 'Phone', icon: PhoneIcon, from: '#6ADD7E', to: '#25A244'},
];

function away(minutes: number): string {
  return minutes === 0 ? 'At your door' : \`\${minutes} min\`;
}

// ============= ROUTE =============

const ROUTE: [number, number][] = [
  [16, 46],
  [84, 46],
  [84, 20],
  [168, 20],
  [168, 48],
  [246, 48],
  [246, 26],
  [308, 26],
];

function along(share: number): [number, number] {
  const lengths = ROUTE.slice(1).map(([x, y], i) => Math.abs(x - ROUTE[i][0]) + Math.abs(y - ROUTE[i][1]));
  let left = share * lengths.reduce((sum, each) => sum + each, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const t = left / lengths[i];
      return [ROUTE[i][0] + (ROUTE[i + 1][0] - ROUTE[i][0]) * t, ROUTE[i][1] + (ROUTE[i + 1][1] - ROUTE[i][1]) * t];
    }
    left -= lengths[i];
  }
  return ROUTE[ROUTE.length - 1];
}
const ROUTE_PATH = ROUTE.map(([x, y], i) => \`\${i === 0 ? 'M' : 'L'}\${x} \${y}\`).join('');
const ROUTE_LENGTH = ROUTE.slice(1).reduce(
  (sum, [x, y], i) => sum + Math.abs(x - ROUTE[i][0]) + Math.abs(y - ROUTE[i][1]),
  0,
);

/** The streets between the shop and the house, with the courier on them. */
function Streets({minutes}: {minutes: number}) {
  const share = (START - minutes) / START;
  const [x, y] = along(share);
  return (
    <svg viewBox="0 0 330 66" aria-hidden="true" {...stylex.props(s.streets)}>
      <rect width="330" height="66" rx="16" fill="#1B1E22" />
      <g stroke="#2C3137" strokeWidth="7" fill="none">
        <path d="M0 46H330M0 20H330M44 0V66M84 0V66M126 0V66M168 0V66M208 0V66M246 0V66M288 0V66" />
      </g>
      <path d="M130 27H162V41H130Z" fill="#1F3A2A" />
      <path d={ROUTE_PATH} fill="none" stroke="#5A626C" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={ROUTE_PATH}
        fill="none"
        stroke="#6FE39A"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={\`\${share * ROUTE_LENGTH} \${ROUTE_LENGTH}\`}
        {...stylex.props(s.travel)}
      />
      <g transform="translate(308 26)">
        <circle r="13" fill="#FFFFFF" />
        <path d="M-6.5 0L0 -6.5L6.5 0V6H-6.5Z" fill="#14171A" />
      </g>
      <g {...stylex.props(s.travel)} style={{transform: \`translate(\${x}px, \${y}px)\`}}>
        <circle r="12" fill="#0B0D0F" />
        <circle r="10" fill="#6FE39A" />
        <path d="M-5 2.5H5M-4 2.5L-1.5 -3H2L4.5 2.5M-1 -5.5H2" stroke="#0B2A17" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function Mark({size}: {size: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#6FE39A" />
      <path d="M20 33V14M20 20Q10 20 10 10Q20 10 20 20ZM20 27Q31 27 31 15Q20 15 20 27Z" fill="#0F4A2A" stroke="#0F4A2A" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

// ============= ISLAND =============

type Shape = 'small' | 'open' | 'arriving' | 'done';

const SIZES: Record<Shape | 'smallDone', {width: number; height: number; radius: number}> = {
  small: {width: 180, height: 38, radius: 19},
  smallDone: {width: 176, height: 38, radius: 19},
  open: {width: 366, height: 212, radius: 40},
  arriving: {width: 366, height: 150, radius: 40},
  done: {width: 366, height: 150, radius: 40},
};

function Island({
  minutes,
  isOpen,
  onToggle,
}: {
  minutes: number;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const [isReplying, setIsReplying] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [isBuzzed, setIsBuzzed] = useState(false);

  const shape: Shape = !isOpen ? 'small' : minutes === 0 ? 'done' : minutes <= NEAR ? 'arriving' : 'open';
  const size = shape === 'small' && minutes === 0 ? SIZES.smallDone : SIZES[shape];

  return (
    <section
      aria-label="Delivery"
      {...stylex.props(s.island, shape === 'arriving' && s.islandNear)}
      style={{width: size.width, height: size.height, borderRadius: size.radius}}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={\`Fernway, \${away(minutes)}. \${isOpen ? 'Fold' : 'Open'}\`}
        onClick={onToggle}
        {...stylex.props(shell.tap, s.cover)}
      />

      <div aria-hidden={shape !== 'small'} {...stylex.props(s.layer, s.small, shape === 'small' && s.layerOn)}>
        <Mark size={24} />
        <span {...stylex.props(shell.grow)} />
        {minutes === 0 ? (
          <>
            <span {...stylex.props(s.smallText)}>Delivered</span>
            <span {...stylex.props(s.tick)}>
              <Icon icon={CheckIcon} size="xsm" />
            </span>
          </>
        ) : (
          <>
            <span {...stylex.props(s.smallText)}>{minutes} min</span>
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="8.5" fill="none" stroke="#38404A" strokeWidth="3" />
              <circle
                cx="11"
                cy="11"
                r="8.5"
                fill="none"
                stroke="#6FE39A"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={\`\${((START - minutes) / START) * 53.4} 53.4\`}
                transform="rotate(-90 11 11)"
              />
            </svg>
          </>
        )}
      </div>

      <div inert={shape !== 'open'} {...stylex.props(s.layer, s.big, shape === 'open' && s.layerOn)}>
        <div {...stylex.props(s.top)}>
          <Mark size={42} />
          <div {...stylex.props(shell.grow)}>
            <p {...stylex.props(s.name)}>Marta has 3 bags</p>
            <p {...stylex.props(s.quiet)}>{reply ? \`You said "\${reply}"\` : 'Fernway Grocer, silver van'}</p>
          </div>
          <span {...stylex.props(s.count)}>
            {minutes}
            <span {...stylex.props(s.countUnit)}>min</span>
          </span>
        </div>
        <Streets minutes={minutes} />
        <div {...stylex.props(s.actions)}>
          {isReplying ? (
            REPLIES.map(each => (
              <button
                key={each}
                type="button"
                onClick={() => {
                  setReply(each);
                  setIsReplying(false);
                }}
                {...stylex.props(shell.tap, s.action, s.replyAction)}>
                {each}
              </button>
            ))
          ) : (
            <>
              <button type="button" onClick={() => setIsReplying(true)} {...stylex.props(shell.tap, s.action)}>
                <Icon icon={MessageCircleIcon} size="sm" />
                Message
              </button>
              <button type="button" onClick={onToggle} {...stylex.props(shell.tap, s.action)}>
                Fold away
              </button>
            </>
          )}
        </div>
      </div>

      <div inert={shape !== 'arriving'} {...stylex.props(s.layer, s.big, shape === 'arriving' && s.layerOn)}>
        <div {...stylex.props(s.top)}>
          <Mark size={42} />
          <div {...stylex.props(shell.grow)}>
            <p {...stylex.props(s.name)}>{minutes === 1 ? 'Marta is outside' : 'Marta is around the corner'}</p>
            <p {...stylex.props(s.quiet)}>{isBuzzed ? 'The front door is open for her' : 'She will need the front door'}</p>
          </div>
        </div>
        <button
          type="button"
          aria-pressed={isBuzzed}
          onClick={() => setIsBuzzed(!isBuzzed)}
          {...stylex.props(shell.tap, s.action, s.buzz, isBuzzed && s.buzzOn)}>
          {isBuzzed ? <Icon icon={CheckIcon} size="sm" /> : null}
          {isBuzzed ? 'Door unlocked' : 'Buzz her in'}
        </button>
      </div>

      <div inert={shape !== 'done'} {...stylex.props(s.layer, s.big, shape === 'done' && s.layerOn)}>
        <div {...stylex.props(s.top)}>
          <Mark size={42} />
          <div {...stylex.props(shell.grow)}>
            <p {...stylex.props(s.name)}>3 bags at your door</p>
            <p {...stylex.props(s.quiet)}>{stars > 0 ? 'Thanks, Marta will see that' : 'How did Marta do?'}</p>
          </div>
        </div>
        <div role="group" aria-label="Rate the delivery" {...stylex.props(s.stars)}>
          {[1, 2, 3, 4, 5].map(each => (
            <button
              key={each}
              type="button"
              aria-pressed={stars === each}
              aria-label={\`\${each} of 5\`}
              onClick={() => setStars(each)}
              {...stylex.props(shell.tap, s.star, each <= stars && s.starOn)}>
              <Icon icon={StarIcon} size="lg" fill={each <= stars ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============= HOME SCREEN =============

function Wallpaper() {
  return (
    <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true" {...stylex.props(s.wallpaper)}>
      <defs>
        <linearGradient id="li-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-hi)" />
          <stop offset="1" stopColor="var(--sky-low)" />
        </linearGradient>
      </defs>
      <rect width="390" height="844" fill="url(#li-sky)" />
      {[[40, 96], [96, 150], [148, 84], [212, 128], [262, 78], [352, 226], [30, 214], [118, 232], [226, 252]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.2} fill="var(--stars)" />
      ))}
      <circle cx="306" cy="150" r="40" fill="var(--sun)" />
      <g fill="var(--clouds)">
        <path d="M44 176Q46 160 62 162Q70 146 88 154Q104 150 106 166Q120 166 118 178H46Z" />
        <path d="M246 186Q250 174 262 176Q270 164 284 172Q298 170 298 182Q308 182 306 190H248Z" />
      </g>
      <path d="M0 470Q80 380 170 440T390 410V844H0Z" fill="var(--hill-a)" />
      <path d="M0 540Q120 450 230 520T390 490V844H0Z" fill="var(--hill-b)" />
      <path d="M0 610Q100 560 210 600T390 570V844H0Z" fill="var(--hill-c)" />
      <path d="M236 844Q200 720 250 660T226 584" stroke="var(--road)" strokeWidth="16" fill="none" strokeLinecap="round" />
      <path d="M0 700Q140 640 390 690V844H0Z" fill="var(--hill-d)" />
      {[[36, 610, 1], [66, 622, 0.8], [330, 584, 1], [358, 596, 0.76], [120, 640, 0.9]].map(([x, y, scale]) => (
        <g key={x} transform={\`translate(\${x} \${y}) scale(\${scale})\`} fill="var(--tree)">
          <path d="M0 -52L15 -18H-15ZM0 -34L19 4H-19Z" />
          <path d="M-2.5 4H2.5V12H-2.5Z" />
        </g>
      ))}
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #14181B)',
  '--color-background-body': 'light-dark(#E6ECEA, #08090B)',
  '--color-accent': 'light-dark(#1C7A47, #6FE39A)',
  '--color-text-accent': 'light-dark(#1C7A47, #6FE39A)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06240F)',
  '--sky-hi': 'light-dark(#8CC7E8, #0B1230)',
  '--sky-low': 'light-dark(#FDEBCB, #3A3F78)',
  '--sun': 'light-dark(#FFF7DC, #DDE3FF)',
  '--stars': 'light-dark(rgba(255,255,255,0), rgba(255,255,255,.8))',
  '--clouds': 'light-dark(rgba(255,255,255,.85), rgba(255,255,255,.08))',
  '--hill-a': 'light-dark(#A9CFC0, #2C3767)',
  '--hill-b': 'light-dark(#7DB59A, #222D57)',
  '--hill-c': 'light-dark(#54977A, #182246)',
  '--hill-d': 'light-dark(#357458, #101835)',
  '--road': 'light-dark(#F6E3BC, #4A5390)',
  '--tree': 'light-dark(#24563F, #0B1129)',
  '--label': 'light-dark(#0E2A20, #FFFFFF)',
  '--glass': 'light-dark(rgba(255,255,255,.72), rgba(20,26,54,.66))',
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
  grow: {flexGrow: 1, minWidth: 0},
  section: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 700, letterSpacing: '-0.01em'},
  note: {margin: 0, fontSize: '14px', lineHeight: '19px', color: 'var(--color-text-secondary)'},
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
});

const s = stylex.create({
  wallpaper: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  bar: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '60px',
    paddingInline: '30px',
    fontSize: '17px',
    fontWeight: 700,
    color: 'var(--label)',
    fontVariantNumeric: 'tabular-nums',
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
  },
  barAway: {opacity: 0},
  island: {
    position: 'absolute',
    insetBlockStart: '12px',
    insetInlineStart: '50%',
    zIndex: 4,
    maxWidth: 'calc(100% - 20px)',
    overflow: 'hidden',
    transform: 'translateX(-50%)',
    color: '#FFFFFF',
    backgroundColor: '#000000',
    transitionProperty: 'width, height, border-radius, box-shadow',
    transitionDuration: {default: '520ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.32,1.32,.42,1)',
  },
  islandNear: {boxShadow: '0 0 0 2px #6FE39A, 0 18px 50px rgba(0,0,0,.4)'},
  cover: {position: 'absolute', inset: 0, outlineColor: '#6FE39A', outlineOffset: '-4px'},
  layer: {
    position: 'absolute',
    insetBlockStart: 0,
    insetInlineStart: '50%',
    opacity: 0,
    filter: 'blur(8px)',
    pointerEvents: 'none',
    transform: 'translateX(-50%) scale(.9)',
    transformOrigin: 'top center',
    transitionProperty: 'opacity, filter, transform',
    transitionDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  layerOn: {opacity: 1, filter: 'none', transform: 'translateX(-50%)', transitionDelay: '90ms'},
  small: {display: 'flex', alignItems: 'center', gap: '8px', width: '100%', height: '38px', paddingInline: '8px 9px', boxSizing: 'border-box'},
  smallText: {fontSize: '15px', fontWeight: 600, color: '#6FE39A', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    color: '#06240F',
    backgroundColor: '#6FE39A',
  },
  big: {width: 'min(366px, 100%)', padding: '18px', boxSizing: 'border-box'},
  top: {display: 'flex', alignItems: 'center', gap: '12px', minHeight: '44px'},
  name: {margin: 0, fontSize: '17px', lineHeight: '22px', fontWeight: 700, color: '#FFFFFF'},
  quiet: {margin: 0, fontSize: '14px', lineHeight: '19px', color: '#AEB6BF'},
  count: {fontSize: '34px', lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.03em', color: '#6FE39A', fontVariantNumeric: 'tabular-nums'},
  countUnit: {marginInlineStart: '3px', fontSize: '15px', letterSpacing: 0},
  streets: {display: 'block', width: '100%', height: '66px', marginBlockStart: '12px'},
  travel: {
    transitionProperty: 'transform, stroke-dasharray',
    transitionDuration: {default: '900ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'linear',
  },
  actions: {display: 'flex', gap: '8px', marginBlockStart: '10px', pointerEvents: 'auto'},
  action: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    flexGrow: 1,
    flexBasis: 0,
    height: '44px',
    borderRadius: '22px',
    textAlign: 'center',
    fontSize: '15px',
    fontWeight: 600,
    color: '#FFFFFF',
    backgroundColor: {default: '#2A2F35', ':hover': '#3A4149'},
    outlineColor: '#6FE39A',
    pointerEvents: 'auto',
  },
  replyAction: {fontSize: '13px', lineHeight: '15px', paddingInline: '6px'},
  buzz: {width: '100%', marginBlockStart: '14px', height: '50px', color: '#06240F', backgroundColor: {default: '#6FE39A', ':hover': '#8CF0B0'}},
  buzzOn: {color: '#6FE39A', backgroundColor: {default: '#16301F', ':hover': '#1C3D28'}},
  stars: {display: 'flex', justifyContent: 'space-between', marginBlockStart: '14px', paddingInline: '10px', pointerEvents: 'auto'},
  star: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', borderRadius: '50%', color: '#7E8893', outlineColor: '#6FE39A', pointerEvents: 'auto'},
  starOn: {color: '#FFD25E'},
  home: {
    position: 'relative',
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: '26px',
    minHeight: 0,
    overflow: 'hidden',
    paddingInline: '24px',
    paddingBlockStart: '76px',
    paddingBlockEnd: '26px',
    transformOrigin: 'center 40%',
    transitionProperty: 'transform, filter',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(.3,.8,.3,1)',
  },
  homeBack: {transform: 'scale(.95)'},
  widgets: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px'},
  widget: {
    display: 'flex',
    flexDirection: 'column',
    height: '158px',
    padding: '16px',
    boxSizing: 'border-box',
    borderRadius: '26px',
    color: 'var(--label)',
    backgroundColor: 'var(--glass)',
    backdropFilter: 'blur(18px)',
  },
  widgetBig: {fontSize: '42px', lineHeight: '46px', fontWeight: 600, letterSpacing: '-0.03em'},
  widgetText: {margin: 0, fontSize: '14px', lineHeight: '19px', fontWeight: 500},
  widgetName: {margin: 0, fontSize: '15px', lineHeight: '20px', fontWeight: 700},
  push: {marginBlockStart: 'auto'},
  bags: {display: 'block', width: '100%', height: '62px'},
  apps: {display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: '18px'},
  app: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', fontSize: '13px', lineHeight: '16px', fontWeight: 500, color: '#FFFFFF', textShadow: '0 1px 4px rgba(0,0,0,.5)'},
  tile: {display: 'grid', placeItems: 'center', width: '60px', height: '60px', borderRadius: '16px', color: '#FFFFFF'},
  panel: {
    position: 'relative',
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '18px',
    paddingBlockEnd: 'max(22px, env(safe-area-inset-bottom))',
    borderStartStartRadius: '28px',
    borderStartEndRadius: '28px',
    backgroundColor: 'var(--canvas)',
  },
  panelTop: {display: 'flex', alignItems: 'center', gap: '12px', marginBlockEnd: '14px'},
  ends: {display: 'flex', justifyContent: 'space-between', marginBlockStart: '6px'},
  play: {width: '52px', height: '52px', flexShrink: 0},
});

// ============= PAGE =============

export default function MobileLiveActivityIsland() {
  const [minutes, setMinutes] = useState(START);
  const [isOpen, setIsOpen] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const go = (next: number) => {
    // The two moments the island speaks up by itself, and the one it folds.
    if (next === NEAR && minutes > NEAR) setIsOpen(true);
    if (next === 0 && minutes > 0) setIsOpen(false);
    setMinutes(next);
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (minutes === 0) {
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => go(minutes - 1), minutes <= NEAR ? STEP_MS * 2 : STEP_MS);
    return () => clearTimeout(timer);
  });

  const toggle = () => {
    if (minutes === 0) {
      setMinutes(START);
      setIsOpen(false);
      setIsPlaying(true);
    } else {
      if (!isPlaying && minutes === START) setIsOpen(false);
      setIsPlaying(!isPlaying);
    }
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <Wallpaper />
        <div aria-hidden="true" {...stylex.props(s.bar, isOpen && s.barAway)}>
          <span>9:41</span>
          <svg width="50" height="14" viewBox="0 0 50 14" fill="currentColor">
            <rect x="0" y="9" width="3.4" height="5" rx="1" />
            <rect x="5" y="6" width="3.4" height="8" rx="1" />
            <rect x="10" y="3" width="3.4" height="11" rx="1" />
            <rect x="15" y="0" width="3.4" height="14" rx="1" />
            <rect x="24.8" y="1.6" width="21" height="10.8" rx="3.4" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
            <rect x="27" y="3.8" width="14" height="6.4" rx="1.8" />
            <rect x="47.4" y="5" width="1.8" height="4" rx="0.9" opacity="0.5" />
          </svg>
        </div>
        <Island minutes={minutes} isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />

        <main {...stylex.props(s.home, isOpen && s.homeBack)}>
          <div {...stylex.props(s.widgets)}>
            <div {...stylex.props(s.widget)}>
              <span {...stylex.props(s.widgetName)}>Fern Hill</span>
              <span {...stylex.props(s.widgetBig)}>64°</span>
              <p {...stylex.props(s.widgetText, s.push)}>Clear until late. A light wind from the west.</p>
            </div>
            <div {...stylex.props(s.widget)}>
              <svg viewBox="0 0 130 62" aria-hidden="true" {...stylex.props(s.bags)}>
                {[[4, '#C98F5B'], [44, '#DDA873'], [84, '#B97D49']].map(([x, color], i) => (
                  <g key={x} transform={\`translate(\${x} 0)\`}>
                    <path d="M8 18Q6 4 14 8T18 18ZM20 18Q22 2 30 6Q32 14 26 19Z" fill={i === 1 ? '#E0573E' : '#4E9A3F'} />
                    <path d="M0 18H36L34 60H2Z" fill={String(color)} />
                    <path d="M0 18H36L35.4 28H0.6Z" fill="#000" opacity="0.12" />
                  </g>
                ))}
              </svg>
              <p {...stylex.props(s.widgetName, s.push)}>{away(minutes)}</p>
              <p {...stylex.props(s.widgetText)}>3 bags, $41.86</p>
            </div>
          </div>
          <div {...stylex.props(s.apps)}>
            {APPS.map(app => (
              <span key={app.name} {...stylex.props(s.app)}>
                <span {...stylex.props(s.tile)} style={{backgroundImage: \`linear-gradient(\${app.from}, \${app.to})\`}}>
                  <Icon icon={app.icon} width={30} height={30} />
                </span>
                {app.name}
              </span>
            ))}
          </div>
        </main>

        <footer {...stylex.props(s.panel)}>
          <div {...stylex.props(s.panelTop)}>
            <div aria-live="polite" {...stylex.props(shell.grow)}>
              <Heading level={1} xstyle={shell.section}>
                {minutes === 0 ? 'Delivered' : minutes <= NEAR ? 'Almost here' : 'On the way'}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {minutes === 0
                  ? 'It folds up. Tap it to rate Marta.'
                  : minutes <= NEAR
                    ? 'It opens by itself when you are needed.'
                    : isOpen
                      ? 'Tap the island to fold it away.'
                      : 'Tap the island to open it.'}
              </p>
            </div>
            <IconButton
              label={minutes === 0 ? 'Play again' : isPlaying ? 'Pause' : 'Play the delivery'}
              variant="primary"
              icon={<Icon icon={minutes === 0 ? RotateCcwIcon : isPlaying ? PauseIcon : PlayIcon} size="md" />}
              onClick={toggle}
              xstyle={s.play}
            />
          </div>
          <Slider
            label="Minutes into the delivery"
            isLabelHidden
            min={0}
            max={START}
            value={START - minutes}
            onChange={(value: number) => {
              setIsPlaying(false);
              go(START - value);
            }}
            formatValue={value => (value === START ? 'Delivered' : \`\${START - value} minutes away\`)}
            valueDisplay="none"
          />
          <div aria-hidden="true" {...stylex.props(shell.note, s.ends)}>
            <span>12 min</span>
            <span>At the door</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
`;export{e as default};