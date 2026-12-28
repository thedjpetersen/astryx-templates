var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Switchstead, moving a small shop off the bills it never chose.
 *
 * Frame: the bakery, and the five pipes that feed it from underground, each as
 * thick as it is expensive | what switching is worth | the five bills, now against
 * next, with the one step each is waiting for.
 *
 * Pick a cheaper supplier and the pipe starts to change over. Tick through sign-up,
 * meter reading, switch day and first bill, and it runs gold. Exit fees are counted
 * before anything is called a saving, and a contract that's nearly up says so.
 *
 * Responsive contract: one 430px column at every width, full height. The scene
 * scales with the column and scrolls away with the list.
 *
 * Color policy: the ground is plum in both modes and live pipes are gold. The rest
 * uses tokens, one plum accent and one green for money kept.
 *
 * Fixture policy: fixed quotes on one fixed day, August 4. No clock is read.
 */

import {useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {CheckIcon, FlameIcon, PhoneIcon, Trash2Icon, WifiIcon, ZapIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const PALETTE = {
  '--stage': 'light-dark(#FFFCF8, #17121A)',
  '--sky': 'light-dark(#FBE3D0, #35233F)',
  '--sun': 'light-dark(#FFC98F, #F3E5C0)',
  '--color-accent': 'light-dark(#5A2B62, #E5B9EC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #32133A)',
  '--color-accent-muted': 'light-dark(#F1E3F3, #3C2543)',
  '--was': 'light-dark(#D9CDD6, #4A3D4F)',
  '--save': 'light-dark(#1E7245, #7FDCA8)',
  '--fee': 'light-dark(#B4400F, #FFA37A)',
} as CSSProperties;

// ============= PHONE =============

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
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  brand: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: {default: '160ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  dock: {
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '10px',
    paddingBlockEnd: 'max(18px, env(safe-area-inset-bottom))',
  },
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= BILLS =============

interface Offer {
  id: string;
  name: string;
  monthly: number;
  catch: string;
}

interface Service {
  id: string;
  name: string;
  icon: LucideIcon;
  now: string;
  monthly: number;
  /** What it costs to leave today. */
  exitFee: number;
  /** When leaving is free. */
  freeFrom?: string;
  monthsLeft: number;
  offers: Offer[];
  /** One date for each step, leaving now. */
  dates: string[];
  /** The same, waiting for the contract to end. */
  waitDates?: string[];
  proof: string;
}

const STEPS = ['Signed up', 'Final reading sent', 'Switched over', 'First bill is right'];

const SERVICES: Service[] = [
  {
    id: 'power',
    name: 'Electricity',
    icon: ZapIcon,
    now: 'Valley Power',
    monthly: 612,
    exitFee: 150,
    freeFrom: 'August 31',
    monthsLeft: 1,
    offers: [
      {id: 'bright', name: 'Brightfield', monthly: 489, catch: 'Price held for two years'},
      {id: 'night', name: 'Nightshift', monthly: 455, catch: 'Only if the ovens run before 6 AM'},
      {id: 'commons', name: 'Commons Co-op', monthly: 531, catch: 'Owned by the shops it supplies'},
    ],
    dates: ['Aug 4', 'Aug 14', 'Aug 15', 'Sep 16'],
    waitDates: ['Aug 4', 'Aug 30', 'Sep 1', 'Oct 2'],
    proof: 'Photograph the meter on the last day',
  },
  {
    id: 'gas',
    name: 'Gas',
    icon: FlameIcon,
    now: 'Harbor Gas',
    monthly: 238,
    exitFee: 60,
    freeFrom: 'December 1',
    monthsLeft: 4,
    offers: [
      {id: 'pilot', name: 'Pilot Light', monthly: 194, catch: 'One year, then you shop again'},
      {id: 'ember', name: 'Ember Mutual', monthly: 207, catch: 'No contract at all'},
    ],
    dates: ['Aug 4', 'Aug 19', 'Aug 20', 'Sep 21'],
    waitDates: ['Aug 4', 'Nov 30', 'Dec 1', 'Jan 2'],
    proof: 'Read the meter out over the phone',
  },
  {
    id: 'internet',
    name: 'Internet',
    icon: WifiIcon,
    now: 'Metrolink',
    monthly: 129,
    exitFee: 0,
    monthsLeft: 0,
    offers: [
      {id: 'loft', name: 'Loft Fiber', monthly: 79, catch: 'Someone has to be in for the install'},
      {id: 'air', name: 'Airwave 5G', monthly: 60, catch: 'Slows down on Saturdays'},
    ],
    dates: ['Jul 21', 'Jul 30', 'Aug 6', 'Sep 6'],
    proof: 'Send the old router back in its box',
  },
  {
    id: 'waste',
    name: 'Waste',
    icon: Trash2Icon,
    now: 'Bin Brothers',
    monthly: 164,
    exitFee: 90,
    freeFrom: 'September 30',
    monthsLeft: 2,
    offers: [
      {id: 'green', name: 'Greenhaul', monthly: 118, catch: 'Takes food scraps too'},
      {id: 'city', name: 'City collection', monthly: 131, catch: 'Tuesdays only'},
    ],
    dates: ['Aug 4', 'Aug 17', 'Aug 18', 'Sep 18'],
    waitDates: ['Aug 4', 'Sep 29', 'Oct 1', 'Nov 1'],
    proof: 'Leave the old bins out front',
  },
  {
    id: 'phone',
    name: 'Phone',
    icon: PhoneIcon,
    now: 'RingRight',
    monthly: 64,
    exitFee: 0,
    monthsLeft: 0,
    offers: [
      {id: 'loftline', name: 'Loft Line', monthly: 22, catch: 'Keeps the number on the shop sign'},
      {id: 'dial', name: 'Dialtone', monthly: 31, catch: 'Works without the internet'},
    ],
    dates: ['Jul 2', 'Jul 9', 'Jul 10', 'Aug 11'],
    proof: 'Ring the shop from outside',
  },
];

interface Progress {
  offerId: string;
  /** Steps finished. Zero is still looking. */
  step: number;
}

const START: Record<string, Progress> = {
  power: {offerId: 'bright', step: 0},
  gas: {offerId: 'pilot', step: 0},
  internet: {offerId: 'loft', step: 2},
  waste: {offerId: 'green', step: 0},
  phone: {offerId: 'loftline', step: 3},
};

const SWITCHED = 3;
const dollars = (amount: number) => \`$\${Math.round(amount).toLocaleString('en-US')}\`;
const offerOf = (service: Service, progress: Progress) => service.offers.find(offer => offer.id === progress.offerId) ?? service.offers[0];

/** The better of leaving today and waiting for the contract to end, over a year. */
function firstYear(service: Service, offer: Offer) {
  const saving = service.monthly - offer.monthly;
  const leaveNow = saving * 12 - service.exitFee;
  const wait = saving * (12 - service.monthsLeft);
  return {saving, isNowBetter: leaveNow >= wait, best: Math.max(leaveNow, wait)};
}

// ============= SCENE =============

const W = 390;
const H = 300;
const GROUND = 158;
const TAP_X = [42, 118.500, 195, 271.500, 348];
const RISE_X = [146, 172, 198, 224, 250];

const g = stylex.create({
  scene: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--sky)'},
  svg: {display: 'block', width: '100%', height: 'auto'},
  pipe: {
    transitionProperty: 'stroke, stroke-width',
    transitionDuration: {default: '500ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  flow: {
    animationName: stylex.keyframes({to: {strokeDashoffset: '-28px'}}),
    animationDuration: '1.4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationPlayState: {default: 'running', '@media (prefers-reduced-motion: reduce)': 'paused'},
  },
  tapRow: {position: 'absolute', insetInline: '8px', bottom: '8px', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))'},
  valve: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    paddingBlock: '4px',
    borderRadius: '14px',
    color: '#FFFFFF',
    outlineColor: '#FFFFFF',
    outlineOffset: '-2px',
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
  },
  knob: {
    display: 'grid',
    placeItems: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '22px',
    backgroundColor: '#5C4766',
    boxShadow: '0 0 0 4px #33203B',
    transitionProperty: 'background-color, color',
    transitionDuration: '400ms',
  },
  knobMid: {backgroundColor: '#33203B', color: '#FFD04F', boxShadow: '0 0 0 2.5px #FFD04F, 0 0 0 5px #33203B'},
  knobOn: {backgroundColor: '#FFD04F', color: '#33203B'},
});

const PIPE = {quiet: '#86708F', live: '#FFD04F'};

function Shop({litCount}: {litCount: number}) {
  return (
    <g>
      <path d={\`M0 \${GROUND}V132c22-12 44-8 62 0s34 2 44 26ZM\${W} \${GROUND}V126c-24-14-50-8-66 4s-26 10-34 28Z\`} fill="#8D5B8C" opacity="0.26" />
      <rect x="112" y="50" width="166" height={GROUND - 50} rx="4" fill="#E0775A" />
      <rect x="112" y="50" width="166" height="12" rx="4" fill="#B8543B" />
      <rect x="238" y="28" width="16" height="26" fill="#B8543B" />
      <path d="M246 22c-7-6 6-10 0-17" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      <text x="195" y="82" textAnchor="middle" fontSize="15" fontWeight="750" fill="#FFFFFF" letterSpacing="0.2">
        Foxglove Bakery
      </text>
      <rect x="126" y="102" width="92" height="46" rx="3" fill={litCount > 0 ? '#FFE7A8' : '#F4D7B6'} />
      <path d="M126 134H218" stroke="#A95D3E" strokeWidth="3" />
      <g fill="#C98236">
        <path d="M133 132c0-9 20-9 20 0Z" />
        <path d="M158 132c0-12 14-12 14 0Z" fill="#B06B28" />
        <path d="M177 132c0-8 17-8 17 0Z" />
        <path d="M198 132c0-11 14-11 14 0Z" fill="#B06B28" />
      </g>
      <path d="M137 128l3-4M143 128l3-4M181 129l2-3M186 129l2-3" stroke="#F1C27B" strokeWidth="1.600" strokeLinecap="round" />
      <rect x="230" y="102" width="34" height="56" rx="3" fill="#6B3040" />
      <rect x="235" y="108" width="24" height="26" rx="2" fill="#FFE7A8" />
      <circle cx="258" cy="142" r="2" fill="#FFD04F" />
      <g>
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <path key={i} d={\`M\${118 + i * 19.250} 90h19.250v10a9.625 7 0 0 1-19.250 0Z\`} fill={i % 2 ? '#FFFFFF' : '#5A2B62'} />
        ))}
      </g>
    </g>
  );
}

function Scene({progress, onOpen}: {progress: Record<string, Progress>; onOpen: (service: Service) => void}) {
  const litCount = SERVICES.filter(service => progress[service.id].step >= SWITCHED).length;
  return (
    <section aria-label="What feeds the shop" {...stylex.props(g.scene)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(g.svg)}>
        <circle cx="330" cy="56" r="22" fill="var(--sun)" />
        <Shop litCount={litCount} />
        <rect x="0" y={GROUND} width={W} height={H - GROUND} fill="#33203B" />
        <rect x="0" y={GROUND} width={W} height="6" fill="#533A5D" />
        <g fill="#472F50">
          <ellipse cx="66" cy="184" rx="13" ry="5" />
          <ellipse cx="318" cy="192" rx="17" ry="6" />
          <ellipse cx="350" cy="176" rx="7" ry="3" />
          <ellipse cx="22" cy="204" rx="8" ry="4" />
        </g>
        {SERVICES.map((service, i) => {
          const {step} = progress[service.id];
          const isLive = step >= SWITCHED;
          const cost = isLive ? offerOf(service, progress[service.id]).monthly : service.monthly;
          const d = \`M\${TAP_X[i]} 256V206Q\${TAP_X[i]} 192 \${TAP_X[i] + (RISE_X[i] - TAP_X[i]) * 0.25} 190L\${RISE_X[i] - (RISE_X[i] - TAP_X[i]) * 0.12} 181Q\${RISE_X[i]} 179 \${RISE_X[i]} \${GROUND - 4}\`;
          return (
            <g key={service.id} fill="none" strokeLinejoin="round">
              <path d={d} stroke={isLive ? PIPE.live : PIPE.quiet} strokeWidth={4 + cost / 48} {...stylex.props(g.pipe)} />
              {step > 0 && !isLive && <path d={d} stroke={PIPE.live} strokeWidth="3.500" strokeDasharray="8 6" {...stylex.props(g.flow)} />}
            </g>
          );
        })}
      </svg>
      <div {...stylex.props(g.tapRow)}>
        {SERVICES.map(service => {
          const {step} = progress[service.id];
          const isLive = step >= SWITCHED;
          return (
            <button key={service.id} type="button" aria-label={\`\${service.name}, \${dollars(isLive ? offerOf(service, progress[service.id]).monthly : service.monthly)} a month\`} {...stylex.props(shell.tap, g.valve)} onClick={() => onOpen(service)}>
              <span {...stylex.props(g.knob, step > 0 && g.knobMid, isLive && g.knobOn)}>
                <Icon icon={service.icon} size="md" />
              </span>
              {dollars(isLive ? offerOf(service, progress[service.id]).monthly : service.monthly)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ============= STYLES =============

const s = stylex.create({
  header: {backgroundColor: 'var(--sky)'},
  worth: {paddingInline: '20px', paddingBlock: '18px 8px'},
  big: {margin: 0, fontSize: '30px', lineHeight: '36px', fontWeight: 750, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', textWrap: 'balance'},
  list: {margin: 0, padding: 0, listStyleType: 'none', paddingInline: '8px', paddingBlockEnd: '20px'},
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    columnGap: '16px',
    rowGap: '6px',
    alignItems: 'center',
    width: '100%',
    paddingInline: '12px',
    paddingBlock: '12px',
    borderRadius: '18px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  name: {fontSize: '17px', lineHeight: '23px', fontWeight: 650},
  save: {fontSize: '17px', lineHeight: '23px', fontWeight: 650, color: 'var(--save)', fontVariantNumeric: 'tabular-nums', textAlign: 'end'},
  bars: {gridColumn: '1 / -1', display: 'block', width: '100%', height: '20px'},
  grow: {transitionProperty: 'width, fill', transitionDuration: {default: '400ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)'},
  step: {display: 'flex', alignItems: 'center', gap: '8px'},
  offers: {display: 'flex', flexDirection: 'column', gap: '8px'},
  offer: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'center',
    gap: '2px 12px',
    paddingInline: '16px',
    paddingBlock: '13px',
    borderRadius: '18px',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
    fontVariantNumeric: 'tabular-nums',
  },
  offerOn: {backgroundColor: 'var(--color-accent-muted)', boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  price: {fontSize: '20px', lineHeight: '24px', fontWeight: 700, textAlign: 'end', letterSpacing: '-0.02em'},
  right: {textAlign: 'end'},
  sum: {display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '16px', lineHeight: '22px', fontVariantNumeric: 'tabular-nums'},
  sumBig: {margin: 0, fontSize: '19px', lineHeight: '25px', fontWeight: 650, color: 'var(--color-text-primary)', textWrap: 'pretty'},
  kept: {color: 'var(--save)'},
  steps: {margin: 0, padding: 0, listStyleType: 'none', position: 'relative'},
  spine: {position: 'absolute', insetInlineStart: '14px', top: '28px', bottom: '28px', width: '4px', borderRadius: '2px', backgroundColor: 'var(--was)'},
  spineOn: {bottom: 'auto', backgroundColor: 'var(--color-accent)', transitionProperty: 'height', transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  stepRow: {display: 'grid', gridTemplateColumns: '32px 1fr auto', alignItems: 'center', gap: '14px', width: '100%', minHeight: '58px', fontSize: '17px', lineHeight: '22px', fontVariantNumeric: 'tabular-nums', borderRadius: '12px'},
  bead: {position: 'relative', display: 'grid', placeItems: 'center', width: '32px', height: '32px', borderRadius: '16px', backgroundColor: 'var(--color-background-popover)', borderWidth: '3px', borderStyle: 'solid', borderColor: 'var(--was)', color: 'var(--color-on-accent)'},
  beadNext: {borderColor: 'var(--color-accent)'},
  beadOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  strong: {fontWeight: 650},
  faint: {color: 'var(--color-text-secondary)'},
  buttons: {display: 'flex', flexDirection: 'column', gap: '4px'},
});

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M4 12.500L14 4l10 8.500V24a1.500 1.500 0 0 1-1.500 1.500h-17A1.500 1.500 0 0 1 4 24Z" fill="var(--color-accent)" />
      <path d="M11 11.500v4M17 11.500v4M9 15.500h10v1.500a5 5 0 0 1-10 0ZM14 22v3.500" fill="none" stroke="#FFD04F" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Now above, next below, on one scale. */
function Bars({service, offer, isLive}: {service: Service; offer: Offer; isLive: boolean}) {
  const scale = 350 / 612;
  return (
    <svg viewBox="0 0 350 20" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.bars)}>
      <rect x="0" y="2" width={service.monthly * scale} height="7" rx="3.500" fill="var(--was)" />
      <rect x="0" y="12" width={offer.monthly * scale} height="7" rx="3.500" fill={isLive ? 'var(--save)' : 'var(--color-accent)'} {...stylex.props(s.grow)} />
    </svg>
  );
}

function datesFor(service: Service, offer: Offer): string[] {
  return firstYear(service, offer).isNowBetter ? service.dates : (service.waitDates ?? service.dates);
}

function statusOf(service: Service, progress: Progress): string {
  const dates = datesFor(service, offerOf(service, progress));
  if (progress.step === 0) {
    const {isNowBetter} = firstYear(service, offerOf(service, progress));
    if (!isNowBetter) return \`Free to leave from \${service.freeFrom}\`;
    return service.exitFee > 0 ? \`Worth the \${dollars(service.exitFee)} exit fee\` : 'Free to leave today';
  }
  if (progress.step >= STEPS.length) return 'All done';
  return [\`Reading due \${dates[1]}\`, \`Switches \${dates[2]}\`, \`Check the bill on \${dates[3]}\`][progress.step - 1];
}

// ============= PAGE =============

export default function MobileUtilitySwitchTracker() {
  const [progress, setProgress] = useState(START);
  const [openId, setOpenId] = useState('power');
  const [isOpen, setIsOpen] = useState(false);

  const kept = SERVICES.filter(each => progress[each.id].step >= SWITCHED).reduce((sum, each) => sum + each.monthly - offerOf(each, progress[each.id]).monthly, 0);
  const possible = SERVICES.reduce((sum, each) => sum + each.monthly - offerOf(each, progress[each.id]).monthly, 0);

  const service = SERVICES.find(each => each.id === openId) ?? SERVICES[0];
  const mine = progress[service.id];
  const offer = offerOf(service, mine);
  const year = firstYear(service, offer);
  const change = (patch: Partial<Progress>) => setProgress(all => ({...all, [service.id]: {...all[service.id], ...patch}}));
  const open = (each: Service) => {
    setOpenId(each.id);
    setIsOpen(true);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header, s.header)}>
          <Mark />
          <Heading level={1} xstyle={[shell.grow, shell.brand]}>
            Switchstead
          </Heading>
        </header>
        <main {...stylex.props(shell.scroll)}>
          <Scene progress={progress} onOpen={open} />
          <div aria-live="polite" {...stylex.props(s.worth)}>
            <Heading level={2} xstyle={s.big}>
              {kept >= possible ? \`Saving \${dollars(kept * 12)} a year\` : \`\${dollars((possible - kept) * 12)} a year to save\`}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {kept >= possible
                ? 'Every bill has been switched.'
                : kept > 0
                  ? \`You’re already keeping \${dollars(kept)} a month.\`
                  : 'Nothing has switched yet.'}
            </p>
          </div>
          <ul {...stylex.props(s.list)}>
            {SERVICES.map(each => {
              const now = progress[each.id];
              const next = offerOf(each, now);
              const isLive = now.step >= SWITCHED;
              return (
                <li key={each.id}>
                  <button type="button" {...stylex.props(shell.tap, s.row)} onClick={() => open(each)}>
                    <span {...stylex.props(s.name)}>{each.name}</span>
                    <span {...stylex.props(s.save)}>
                      {dollars(each.monthly - next.monthly)} {isLive ? 'saved' : 'less'}
                    </span>
                    <Bars service={each} offer={next} isLive={isLive} />
                    <span {...stylex.props(shell.note)}>{statusOf(each, now)}</span>
                    <span {...stylex.props(shell.note, s.right)}>{now.step > 0 ? next.name : \`with \${next.name}\`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </main>
      </div>

      <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label={service.name} height="hug" padding={5} style={SHEET}>
        {mine.step === 0 ? (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {service.name}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {service.now} charges {dollars(service.monthly)} a month for what you use.
              </p>
            </div>
            <div role="radiogroup" aria-label="Suppliers" {...stylex.props(s.offers)}>
              {service.offers.map(each => {
                const isOn = each.id === offer.id;
                return (
                  <button key={each.id} type="button" role="radio" aria-checked={isOn} {...stylex.props(shell.tap, s.offer, isOn && s.offerOn)} onClick={() => change({offerId: each.id})}>
                    <span {...stylex.props(s.name)}>{each.name}</span>
                    <span {...stylex.props(s.price)}>{dollars(each.monthly)}</span>
                    <span {...stylex.props(shell.note)}>{each.catch}</span>
                    <span {...stylex.props(shell.note, s.right)}>a month</span>
                  </button>
                );
              })}
            </div>
            <div aria-live="polite" {...stylex.props(s.sum)}>
              <p {...stylex.props(s.sumBig)}>
                <span {...stylex.props(s.kept)}>{dollars(year.best)} better off</span> after a year
              </p>
              <p {...stylex.props(shell.note)}>
                {service.exitFee === 0
                  ? 'There’s nothing to pay to leave.'
                  : year.isNowBetter
                    ? \`That’s after the \${dollars(service.exitFee)} fee for leaving now. Waiting for \${service.freeFrom} costs more.\`
                    : \`That’s waiting until \${service.freeFrom}. Leaving today costs \${dollars(service.exitFee)}.\`}
              </p>
            </div>
            <Button
              label={\`Switch to \${offer.name}\`}
              variant="primary"
              width="100%"
              xstyle={shell.cta}
              onClick={() => change({step: 1})}
            />
          </div>
        ) : (
          <div {...stylex.props(shell.sheetBody)}>
            <div>
              <Heading level={2} xstyle={shell.title}>
                {service.now} to {offer.name}
              </Heading>
              <p {...stylex.props(shell.note)}>
                {mine.step >= SWITCHED ? \`\${dollars(year.saving)} less every month.\` : 'The old one stays on until the new one starts.'}
              </p>
            </div>
            <ol {...stylex.props(s.steps)}>
              <span aria-hidden="true" {...stylex.props(s.spine)} />
              <span aria-hidden="true" {...stylex.props(s.spine, s.spineOn)} style={{height: Math.max(0, Math.min(mine.step, STEPS.length) - 1) * 58}} />
              {STEPS.map((step, i) => {
                const isDone = i < mine.step;
                const isNext = i === mine.step;
                return (
                  <li key={step}>
                    <button
                      type="button"
                      aria-pressed={isDone}
                      disabled={i > mine.step}
                      {...stylex.props(shell.tap, s.stepRow, i > mine.step && s.faint)}
                      onClick={() => change({step: isDone ? i : i + 1})}>
                      <span {...stylex.props(s.bead, isNext && s.beadNext, isDone && s.beadOn)}>{isDone && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}</span>
                      <span>
                        <span {...stylex.props(isNext && s.strong)}>{step}</span>
                        {isNext && i === 1 && <p {...stylex.props(shell.note)}>{service.proof}</p>}
                      </span>
                      <span {...stylex.props(s.faint)}>{datesFor(service, offer)[i]}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {mine.step < STEPS.length ? (
              <Button label={['', 'Reading sent', 'It’s switched over', 'The bill is right'][mine.step]} variant="primary" width="100%" xstyle={shell.cta} onClick={() => change({step: mine.step + 1})} />
            ) : (
              <Button label="Done" variant="primary" width="100%" xstyle={shell.cta} onClick={() => setIsOpen(false)} />
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
`;export{e as default};