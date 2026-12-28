var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Subscription Paywall Sheet: the upgrade sheet a sleep app raises when someone
 * taps a locked story.
 *
 * Frame: the app's night scene fills the screen with the story they wanted. A
 * bottom sheet rises over it with the trial, day by day, and two plans.
 *
 * The sheet is honest about money: the days, the price, and the charge date all
 * come from the chosen plan, and the reminder can be turned off. Closing it goes
 * back to the locked story, starting the trial unlocks that same story, and
 * restoring looks for an older purchase.
 *
 * Responsive contract:
 * - >=820px: the sheet is up to 900px wide, trial beside plans.
 * - <820px: one column, plans under the trial, the button pinned to the bottom.
 *
 * Color: lavender. The night scene is a picture, so it stays dark in both
 * schemes. The sheet follows the scheme.
 *
 * Fixture policy: today is Friday, July 3, 2026, so the trial ends July 10. The
 * only timers are the short wait while restoring and the story's own clock.
 */

import {useEffect, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Switch} from '@astryxdesign/core/Switch';
import {
  BellIcon,
  BellOffIcon,
  CheckIcon,
  LockIcon,
  LockOpenIcon,
  PauseIcon,
  PlayIcon,
  StarIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PlanId = 'yearly' | 'monthly';

const PLANS: Record<
  PlanId,
  {name: string; price: string; per: string; detail: string; badge?: string}
> = {
  yearly: {
    name: 'Yearly',
    price: '$7.50',
    per: 'a month',
    detail: '$89.99 once a year',
    // 12 months at $12.49 is $149.88, so $89.99 is 40% less.
    badge: 'Save 40%',
  },
  monthly: {name: 'Monthly', price: '$12.49', per: 'a month', detail: '$12.49 every month'},
};
const PLAN_IDS: PlanId[] = ['yearly', 'monthly'];
const CHARGE: Record<PlanId, string> = {yearly: '$89.99 a year', monthly: '$12.49 a month'};

const STORY_SECONDS = 24 * 60;

const STARS = [
  [84, 92, 1.6], [180, 210, 1.1], [262, 64, 1.4], [350, 156, 1], [436, 88, 1.8], [520, 238, 1.1],
  [596, 52, 1.2], [688, 128, 1], [742, 270, 1.3], [828, 70, 1.5], [904, 190, 1], [1136, 60, 1.2],
  [1278, 120, 1.1], [1346, 206, 1.4], [1398, 76, 1], [48, 300, 1.1], [640, 330, 1],
];

// ============= STYLES =============

const STACK = '@media (max-width: 819px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5B3FC4, #C0AEFF)',
  '--color-text-accent': 'light-dark(#5335BA, #C9BAFF)',
  '--color-icon-accent': 'light-dark(#5335BA, #C9BAFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1E1244)',
  '--color-accent-muted': 'light-dark(#EFEAFF, #332B55)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1D1A2B)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1D1A2B)',
  '--color-text-primary': 'light-dark(#1C1633, #F2EFFC)',
  '--color-text-secondary': 'light-dark(#5D5676, #B4ADCB)',
  '--color-border': 'light-dark(#E4DFF3, #37314D)',
  '--color-border-emphasized': 'light-dark(#C6BEDF, #554D70)',
  '--color-neutral': 'light-dark(rgba(72, 50, 160, 0.09), rgba(214, 204, 255, 0.13))',
  '--color-overlay': 'rgba(13, 9, 34, 0.42)',
  '--lm-cta': 'light-dark(#5B3FC4, #B8A4FF)',
  '--lm-cta-hover': 'light-dark(#4E33B2, #C6B6FF)',
  '--lm-badge': '#FFDF8E',
  '--lm-star': 'light-dark(#B97900, #FFDF8E)',
} as CSSProperties;

const drift = stylex.keyframes({
  from: {transform: 'translateX(0)'},
  to: {transform: 'translateX(-26px)'},
});

const s = stylex.create({
  stage: {
    position: 'relative',
    minHeight: '100dvh',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#17123A',
    color: '#FFFFFF',
    fontFamily: 'var(--font-family-body)',
    overflow: 'hidden',
  },

  // ---- the app behind ----
  scene: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  moon: {
    position: 'absolute',
    insetBlockStart: {default: 44, [STACK]: 6},
    insetInlineEnd: {default: '9%', [STACK]: -6},
    width: {default: 264, [STACK]: 190},
    height: 'auto',
    transitionProperty: 'opacity',
    transitionDuration: '300ms',
  },
  water: {
    animationName: {default: drift, [REDUCED]: 'none'},
    animationDuration: '9s',
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
    animationTimingFunction: 'ease-in-out',
  },
  story: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingBlockStart: {default: 92, [STACK]: 34},
    paddingInline: 20,
    textAlign: 'center',
    transform: {default: 'translateY(0)', [REDUCED]: 'none'},
    transitionProperty: 'transform',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.2, 1)',
  },
  storyBehind: {opacity: {default: 1, [STACK]: 0}},
  storyLow: {transform: {default: 'translateY(14vh)', [STACK]: 'translateY(20vh)', [REDUCED]: 'none'}},
  storyKind: {fontSize: 15, lineHeight: '22px', color: '#CFC6F5'},
  h1: {
    margin: 0,
    marginBlockStart: 2,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 46, [STACK]: 34},
    lineHeight: {default: '54px', [STACK]: '42px'},
    fontWeight: 700,
    letterSpacing: '-0.03em',
    color: '#FFFFFF',
  },
  play: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    marginBlockStart: 24,
    paddingInline: 26,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: '#FFFFFF', ':hover': '#EDE8FF'},
    color: '#241A52',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 680,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid #FFDF8E'},
    outlineOffset: 3,
  },
  playShape: {width: 20, height: 20, fill: 'currentColor'},
  clock: {
    width: 260,
    marginBlockStart: 20,
    fontSize: 14,
    lineHeight: '20px',
    color: '#CFC6F5',
    fontVariantNumeric: 'tabular-nums',
  },
  bar: {height: 4, borderRadius: 2, marginBlockEnd: 8, backgroundColor: 'rgba(255, 255, 255, 0.24)', overflow: 'hidden'},
  barFill: (share: number) => ({
    width: \`\${share}%\`,
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#FFDF8E',
  }),

  // ---- sheet ----
  sheet: {
    maxWidth: 900,
    borderStartStartRadius: 32,
    borderStartEndRadius: 32,
    marginInline: 'auto',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  body: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 56,
    paddingInline: {default: 44, [STACK]: 20},
    paddingBlock: {default: '34px 34px', [STACK]: '30px 0'},
    textAlign: 'start',
  },
  close: {
    position: 'absolute',
    insetBlockStart: 14,
    insetInlineEnd: {default: 18, [STACK]: 14},
    zIndex: 1,
  },
  closeButton: {width: 40, height: 40, borderRadius: 999},
  h2: {
    margin: 0,
    paddingInlineEnd: {default: 0, [STACK]: 40},
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 36, [STACK]: 29},
    lineHeight: {default: '42px', [STACK]: '35px'},
    fontWeight: 720,
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: 10,
    fontSize: {default: 16, [STACK]: 15},
    lineHeight: {default: '24px', [STACK]: '22px'},
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  days: {margin: 0, marginBlockStart: {default: 28, [STACK]: 20}, padding: 0, listStyleType: 'none'},
  day: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr)',
    columnGap: 14,
    minHeight: {default: 76, [STACK]: 64},
  },
  dayLast: {minHeight: 44},
  dayDot: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    borderRadius: '50%',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
  },
  dayDotOn: {backgroundColor: 'var(--lm-cta)', color: 'var(--color-on-accent)'},
  dayLine: {
    position: 'absolute',
    insetBlockStart: 20,
    insetBlockEnd: -20,
    insetInlineStart: 16,
    width: 8,
    backgroundColor: 'var(--color-accent-muted)',
  },
  dayLineFirst: {
    backgroundImage: 'linear-gradient(var(--lm-cta), var(--color-accent-muted) 85%)',
  },
  dayTitle: {display: 'block', fontSize: 16, lineHeight: '22px', fontWeight: 680},
  dayText: {
    display: 'block',
    fontSize: 15,
    lineHeight: '21px',
    color: 'var(--color-text-secondary)',
  },
  remind: {marginBlockStart: {default: 22, [STACK]: 16}},

  buy: {display: 'flex', flexDirection: 'column', paddingBlockStart: {default: 36, [STACK]: 18}},
  plans: {display: 'flex', flexDirection: 'column', gap: 10, margin: 0, padding: 0, borderWidth: 0},
  plan: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    paddingBlock: {default: 17, [STACK]: 13},
    paddingInline: 16,
    borderRadius: 20,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    cursor: 'pointer',
    outline: {default: 'none', ':has(:focus-visible)': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  planOn: {
    backgroundColor: 'var(--color-accent-muted)',
    boxShadow: 'inset 0 0 0 2.5px var(--lm-cta)',
  },
  radio: {position: 'absolute', opacity: 0, width: 1, height: 1},
  mark: {
    display: 'grid',
    placeItems: 'center',
    width: 24,
    height: 24,
    borderRadius: '50%',
    boxShadow: 'inset 0 0 0 2px var(--color-border-emphasized)',
    color: 'transparent',
  },
  markOn: {backgroundColor: 'var(--lm-cta)', color: 'var(--color-on-accent)', boxShadow: 'none'},
  planName: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, lineHeight: '24px', fontWeight: 680},
  badge: {
    paddingInline: 8,
    borderRadius: 999,
    backgroundColor: 'var(--lm-badge)',
    color: '#3B2900',
    fontSize: 13,
    lineHeight: '22px',
    fontWeight: 720,
    whiteSpace: 'nowrap',
  },
  planPrice: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},
  price: {display: 'block', fontSize: 21, lineHeight: '26px', fontWeight: 720, letterSpacing: '-0.02em'},
  pay: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    marginBlockStart: {default: 20, [STACK]: 16},
    marginInline: {default: 0, [STACK]: -20},
    paddingInline: {default: 0, [STACK]: 20},
    paddingBlock: {default: 0, [STACK]: '12px 8px'},
    position: {default: 'static', [STACK]: 'sticky'},
    insetBlockEnd: 0,
    backgroundColor: 'var(--color-background-surface)',
    textAlign: 'center',
  },
  cta: {
    width: '100%',
    minHeight: 56,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'var(--lm-cta)', ':hover': 'var(--lm-cta-hover)'},
    color: 'var(--color-on-accent)',
    fontFamily: 'inherit',
    fontSize: 18,
    lineHeight: '24px',
    fontWeight: 720,
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.985)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  fine: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'balance',
  },
  rating: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 14,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  ratingStars: {display: 'flex', gap: 1, color: 'var(--lm-star)'},
  ratingStar: {width: 16, height: 16, fill: 'currentColor'},
  links: {
    display: 'flex',
    justifyContent: 'center',
    marginBlockStart: {default: 8, [STACK]: 0},
    paddingBlockEnd: {default: 0, [STACK]: 18},
  },
});

// ============= PIECES =============

function NightScene() {
  return (
    <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" {...stylex.props(s.scene)} aria-hidden="true">
      <defs>
        <linearGradient id="lm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17123A" />
          <stop offset="0.55" stopColor="#46358C" />
          <stop offset="1" stopColor="#9A7BC8" />
        </linearGradient>
        <linearGradient id="lm-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE9B4" stopOpacity="0.42" />
          <stop offset="1" stopColor="#FFE9B4" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lm-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6C55A8" />
          <stop offset="1" stopColor="#1D1647" />
        </linearGradient>
      </defs>
      <rect width="1440" height="640" fill="url(#lm-sky)" />
      {STARS.map(([x, y, r]) => (
        <circle key={\`\${x} \${y}\`} cx={x} cy={y} r={r * 1.4} fill="#EDE6FF" />
      ))}

      <path d="M0 560c140-92 250-70 372-18s214 20 318-34 232-60 344 4 268 62 406-26v160H0Z" fill="#3B2C78" />
      <path d="M0 604c180-54 316-22 470 6s330-28 500-22 300 40 470-12v90H0Z" fill="#2A1F5C" />
      <path d="M292 470h28l6 134h-40Z" fill="#EDE6FF" />
      <path d="M289 500h34l1.5 24h-37ZM287 552h38l1.5 24h-41Z" fill="#D9705E" />
      <path d="M290 470h32v-22h-32Z" fill="#FFDF8E" />
      <path d="M286 448h40l-20-20Z" fill="#D9705E" />
      <path d="M322 448l420-52v78l-420-14Z" fill="url(#lm-beam)" />
      <rect y="628" width="1440" height="272" fill="url(#lm-sea)" />
      <g {...stylex.props(s.water)} stroke="#FFE9B4" strokeWidth="5" strokeLinecap="round" opacity="0.5">
        <path d="M1112 654h138M1138 680h92M1096 708h172M1150 738h70M1120 770h130M1154 806h64" />
      </g>
      <g {...stylex.props(s.water)} stroke="#B9A6E8" strokeWidth="3" strokeLinecap="round" opacity="0.35">
        <path d="M120 676h110M300 716h170M610 690h84M700 762h150M180 806h130M1230 716h120M1180 800h150M470 842h150" />
      </g>
      <path d="M612 742c40 16 124 16 168 0l-18 34c-34 9-100 9-132 0Z" fill="#17123A" />
      <path d="M694 742V612l62 112Z" fill="#EDE6FF" />
      <path d="M686 742V636l-46 90Z" fill="#CFC0F5" />
    </svg>
  );
}

function Moon({isHidden}: {isHidden: boolean}) {
  return (
    <svg viewBox="0 0 264 264" {...stylex.props(s.moon, isHidden && s.storyBehind)} aria-hidden="true">
      <circle cx="132" cy="132" r="132" fill="#FFE9B4" opacity="0.08" />
      <circle cx="132" cy="132" r="96" fill="#FFE9B4" opacity="0.14" />
      <circle cx="132" cy="132" r="62" fill="#FFEBC0" />
      <circle cx="110" cy="116" r="9" fill="#F0D597" />
      <circle cx="150" cy="148" r="14" fill="#F0D597" />
      <circle cx="142" cy="102" r="5" fill="#F0D597" />
    </svg>
  );
}

interface DayProps {
  icon: LucideIcon;
  title: string;
  text: string;
  isOn?: boolean;
  isLast?: boolean;
}

function Day({icon, title, text, isOn = false, isLast = false}: DayProps) {
  return (
    <li {...stylex.props(s.day, isLast && s.dayLast)}>
      {!isLast && <span {...stylex.props(s.dayLine, isOn && s.dayLineFirst)} />}
      <span {...stylex.props(s.dayDot, isOn && s.dayDotOn)}>
        <Icon icon={icon} size="sm" color="inherit" />
      </span>
      <span>
        <span {...stylex.props(s.dayTitle)}>{title}</span>
        <span {...stylex.props(s.dayText)}>{text}</span>
      </span>
    </li>
  );
}

function clockTime(seconds: number): string {
  return \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;
}

// ============= PAGE =============

type Restore = 'idle' | 'looking' | 'none';

export default function SubscriptionPaywallSheet() {
  const [isOpen, setIsOpen] = useState(true);
  const [plan, setPlan] = useState<PlanId>('yearly');
  const [hasReminder, setHasReminder] = useState(true);
  const [restore, setRestore] = useState<Restore>('idle');
  const [isMember, setIsMember] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [heard, setHeard] = useState(0);

  useEffect(() => {
    if (restore !== 'looking') return undefined;
    const timer = window.setTimeout(() => setRestore('none'), 1300);
    return () => window.clearTimeout(timer);
  }, [restore]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => setHeard(value => Math.min(STORY_SECONDS, value + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const listen = () => {
    setIsOpen(false);
    setIsPlaying(true);
  };

  let storyButton = {label: 'Play the story', icon: PlayIcon as LucideIcon, act: listen};
  if (!isMember) storyButton = {label: 'Unlock this story', icon: LockIcon, act: () => setIsOpen(true)};
  else if (isPlaying) storyButton = {label: 'Pause', icon: PauseIcon, act: () => setIsPlaying(false)};

  let restoreLabel = 'Restore purchase';
  if (restore === 'looking') restoreLabel = 'Looking';
  if (restore === 'none') restoreLabel = 'No purchase found';

  const charge = CHARGE[plan];
  const StoryGlyph = storyButton.icon;

  return (
    <main style={brandVars} {...stylex.props(s.stage)}>
      <NightScene />
      <Moon isHidden={isOpen} />
      <section aria-label="Sleep story" {...stylex.props(s.story, isOpen ? s.storyBehind : s.storyLow)}>
        <span {...stylex.props(s.storyKind)}>Lumo sleep story, 24 minutes</span>
        <h1 {...stylex.props(s.h1)}>The Harbor at Midnight</h1>
        <button type="button" onClick={storyButton.act} {...stylex.props(s.play)}>
          {isMember ? (
            <StoryGlyph {...stylex.props(s.playShape)} strokeWidth={0} />
          ) : (
            <Icon icon={LockIcon} size="sm" color="inherit" />
          )}
          {storyButton.label}
        </button>
        {isMember && (
          <div {...stylex.props(s.clock)}>
            <div {...stylex.props(s.bar)}>
              <div {...stylex.props(s.barFill((heard / STORY_SECONDS) * 100))} />
            </div>
            {clockTime(heard)} of {clockTime(STORY_SECONDS)}
          </div>
        )}
      </section>

      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label={isMember ? 'Your trial' : 'Try Lumo Plus'}
        height="hug"
        padding={0}
        xstyle={s.sheet}>
        <div {...stylex.props(s.body)}>
          <div {...stylex.props(s.close)}>
            <IconButton
              label="Close"
              icon={<Icon icon={XIcon} size="sm" color="inherit" />}
              variant="secondary"
              xstyle={s.closeButton}
              onClick={() => setIsOpen(false)}
            />
          </div>

          <section aria-label="How the trial works">
            <h2 {...stylex.props(s.h2)}>{isMember ? 'Your free week has started' : 'Sleep better, free for a week'}</h2>
            <p {...stylex.props(s.lead)}>
              {isMember
                ? 'All 240 stories are open, starting with the one you picked.'
                : 'All 240 sleep stories, every soundscape, and downloads for the plane.'}
            </p>
            <ol {...stylex.props(s.days)}>
              <Day
                icon={isMember ? CheckIcon : LockOpenIcon}
                title="Today"
                text={isMember ? 'Everything is open.' : 'Everything opens. You pay nothing.'}
                isOn
              />
              <Day
                icon={hasReminder ? BellIcon : BellOffIcon}
                title="Wednesday, July 8"
                text={hasReminder ? 'We remind you the trial is ending.' : 'No reminder. Turn it on below.'}
              />
              <Day icon={StarIcon} title="Friday, July 10" text={\`Your plan starts at \${charge}.\`} isLast />
            </ol>
            <div {...stylex.props(s.remind)}>
              <Switch
                label="Remind me two days before it ends"
                value={hasReminder}
                onChange={setHasReminder}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
            </div>
          </section>

          {isMember ? (
            <section aria-label="Your plan" {...stylex.props(s.buy)}>
              <div {...stylex.props(s.plan, s.planOn)}>
                <span {...stylex.props(s.mark, s.markOn)}>
                  <Icon icon={CheckIcon} size="xsm" color="inherit" />
                </span>
                <span>
                  <span {...stylex.props(s.planName)}>{PLANS[plan].name} plan</span>
                  <span {...stylex.props(s.dayText)}>Starts July 10</span>
                </span>
                <span {...stylex.props(s.planPrice)}>
                  <span {...stylex.props(s.price)}>$0.00</span>
                  <span {...stylex.props(s.dayText)}>today</span>
                </span>
              </div>
              <div {...stylex.props(s.pay)}>
                <button type="button" onClick={listen} {...stylex.props(s.cta)}>
                  Play the story
                </button>
                <p {...stylex.props(s.fine)}>
                  Cancel by July 9 and you pay nothing. You keep the rest of your week.
                </p>
              </div>
              <div {...stylex.props(s.links)}>
                <Button
                  label="Cancel the trial"
                  variant="ghost"
                  onClick={() => {
                    setIsMember(false);
                    setIsPlaying(false);
                    setHeard(0);
                  }}
                />
              </div>
            </section>
          ) : (
            <section aria-label="Choose a plan" {...stylex.props(s.buy)}>
              <div role="radiogroup" aria-label="Plan" {...stylex.props(s.plans)}>
                {PLAN_IDS.map(id => {
                  const option = PLANS[id];
                  const isOn = plan === id;
                  return (
                    <label key={id} {...stylex.props(s.plan, isOn && s.planOn)}>
                      <input
                        type="radio"
                        name="lumo-plan"
                        checked={isOn}
                        onChange={() => setPlan(id)}
                        {...stylex.props(s.radio)}
                      />
                      <span {...stylex.props(s.mark, isOn && s.markOn)}>
                        <Icon icon={CheckIcon} size="xsm" color="inherit" />
                      </span>
                      <span>
                        <span {...stylex.props(s.planName)}>
                          {option.name}
                          {option.badge && <span {...stylex.props(s.badge)}>{option.badge}</span>}
                        </span>
                        <span {...stylex.props(s.dayText)}>{option.detail}</span>
                      </span>
                      <span {...stylex.props(s.planPrice)}>
                        <span {...stylex.props(s.price)}>{option.price}</span>
                        <span {...stylex.props(s.dayText)}>{option.per}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div {...stylex.props(s.rating)}>
                <span {...stylex.props(s.ratingStars)}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <StarIcon key={star} {...stylex.props(s.ratingStar)} strokeWidth={0} />
                  ))}
                </span>
                4.8 from 210,000 sleepers
              </div>
              <div {...stylex.props(s.pay)}>
                <button type="button" onClick={() => setIsMember(true)} {...stylex.props(s.cta)}>
                  Start my free week
                </button>
                <p {...stylex.props(s.fine)}>Free until July 10, then {charge}. Cancel anytime.</p>
              </div>
              <div {...stylex.props(s.links)}>
                <Button
                  label={restoreLabel}
                  variant="ghost"
                  isLoading={restore === 'looking'}
                  onClick={() => setRestore('looking')}
                />
                <Button label="Terms" variant="ghost" href="#terms" />
                <Button label="Privacy" variant="ghost" href="#privacy" />
              </div>
            </section>
          )}
        </div>
      </BottomSheet>
    </main>
  );
}
`;export{e as default};