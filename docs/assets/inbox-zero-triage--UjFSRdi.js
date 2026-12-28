var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Inbox Zero Triage: one email at a time, one decision each, until the street
 * is lit.
 *
 * Frame: top bar, a 340px queue on the left with the street scene under it, and
 * the open email with an action dock pinned to the bottom edge. Every email you
 * clear lights one window. When the last one goes, the street fills the page.
 *
 * Keys: E archive, S snooze (then 1 to 3), R reply, J and K move, Z undo.
 * On a phone, swipe right to archive and left to snooze.
 *
 * Responsive contract:
 * - >860px: queue beside the email.
 * - <=860px: the queue hides, the email fills the screen, the dock has two rows
 *   at most, and key hints hide.
 *
 * Fixture policy: eight emails from Thursday, July 2, 2026. No clocks or
 * randomness.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  ArchiveIcon,
  ClockIcon,
  FileTextIcon,
  ReplyIcon,
  SendHorizontalIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

interface Email {
  id: string;
  from: string;
  address: string;
  time: string;
  subject: string;
  body: string[];
  file?: {name: string; size: string};
  replies?: string[];
}

const EMAILS: Email[] = [
  {
    id: 'budget',
    from: 'Priya Raman',
    address: 'priya@halden.co',
    time: '8:12 AM',
    subject: 'Q3 budget, final numbers',
    body: [
      'Morning! The Q3 numbers are final. We came in $14,200 under on contractors, so I moved that into the research line like we talked about.',
      'Nothing else changed since Tuesday. If it looks right to you I’ll send it to finance at noon.',
    ],
    file: {name: 'Q3 budget final.pdf', size: '248 KB'},
    replies: ['Looks right. Send it.', 'Hold until I’ve read it.'],
  },
  {
    id: 'lease',
    from: 'Marcus Webb',
    address: 'marcus@fillmorelofts.com',
    time: '7:58 AM',
    subject: 'Your lease renewal',
    body: [
      'Hi Sam, your lease ends August 31. I can offer another twelve months at $2,940, which is $60 more than now.',
      'I need an answer by July 15. If you want to talk it over I’m in the office every afternoon this week.',
    ],
    file: {name: 'Renewal offer.pdf', size: '96 KB'},
    replies: ['I’d like to renew.', 'Can we talk this afternoon?'],
  },
  {
    id: 'digest',
    from: 'Design Weekly',
    address: 'hello@designweekly.com',
    time: '7:30 AM',
    subject: 'The quiet comeback of the serif',
    body: [
      'Four new typefaces this month share one idea: long reading should feel like paper again. We talked to the people who drew them.',
      'Also this week: a museum map you can fold, and why hospital signs are getting bigger.',
    ],
  },
  {
    id: 'review',
    from: 'Jonah Reyes',
    address: 'jonah@halden.co',
    time: '7:04 AM',
    subject: 'Can you look at the onboarding copy?',
    body: [
      'I rewrote the first three screens so they stop explaining the product before you’ve touched it. The old version took 41 seconds to read. This one takes nine.',
      'The part I’m least sure about is the second screen. Does it still make sense without the picture?',
    ],
    replies: ['It makes sense. Ship it.', 'I’ll read it after lunch.'],
  },
  {
    id: 'flight',
    from: 'Cobalt Air',
    address: 'trips@cobaltair.com',
    time: '6:41 AM',
    subject: 'Check in for Denver',
    body: [
      'Flight 418 to Denver leaves Friday at 9:25 AM from gate B14. You’re in seat 12A.',
      'Check-in is open now and closes an hour before you fly.',
    ],
    file: {name: 'Boarding pass.pdf', size: '61 KB'},
  },
  {
    id: 'mom',
    from: 'Elena Okafor',
    address: 'elena.okafor@mailbox.com',
    time: '6:15 AM',
    subject: 'Sunday',
    body: [
      'Your dad is making the lamb again so please come hungry. Bring Theo if he’s back in town.',
      'And bring my blue dish. I know you have it.',
    ],
    replies: ['We’ll both be there. Dish too.', 'What time?'],
  },
  {
    id: 'invoice',
    from: 'Tally Street Print',
    address: 'billing@tallystreet.com',
    time: 'Yesterday',
    subject: 'Receipt for your posters',
    body: [
      'Thanks for your order. We charged $186.40 to the card ending in 4418 for 40 posters on 100 lb. stock.',
      'They’ll be ready for pickup on Monday after 10 AM.',
    ],
    file: {name: 'Receipt 2207.pdf', size: '34 KB'},
  },
  {
    id: 'talk',
    from: 'Noor Haddad',
    address: 'noor@smallroomtalks.org',
    time: 'Yesterday',
    subject: 'Would you speak in October?',
    body: [
      'We’re putting together a night of short talks on October 14 and your name came up twice. It’s ten minutes, sixty people, no slides required.',
      'If you’re in, send me a working title. It can change.',
    ],
    replies: ['I’m in. Title to follow.', 'Not this time, but ask me again.'],
  },
];

const SNOOZES = [
  {id: 'today', label: 'This afternoon', when: 'Today, 1 PM'},
  {id: 'tomorrow', label: 'Tomorrow', when: 'Friday, 8 AM'},
  {id: 'week', label: 'Next week', when: 'Monday, 8 AM'},
];

type Outcome =
  | {kind: 'archived'}
  | {kind: 'snoozed'; when: string}
  | {kind: 'replied'; text: string};

interface Step {
  id: string;
  outcome: Outcome;
}

type Dock = 'actions' | 'snooze' | 'reply';

function describe(outcome: Outcome): string {
  if (outcome.kind === 'archived') return 'Archived';
  if (outcome.kind === 'replied') return 'Reply sent';
  return \`Back \${outcome.when}\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 860px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#C2412D, #FF9B85)',
  '--color-text-accent': 'light-dark(#B03722, #FF9B85)',
  '--color-icon-accent': 'light-dark(#C2412D, #FF9B85)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0F06)',
  '--color-accent-muted': 'light-dark(#FBE9E4, #43241D)',
  '--color-background-body': 'light-dark(#FFFFFF, #17151A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #211E25)',
  '--color-background-popover': 'light-dark(#FFFFFF, #28242D)',
  '--color-text-primary': 'light-dark(#1D181C, #EDE8EC)',
  '--color-text-secondary': 'light-dark(#6A6167, #ACA3AA)',
  '--color-border': 'light-dark(#ECE6E8, #332E38)',
  '--color-border-emphasized': 'light-dark(#D3C9CD, #4B4451)',
  '--color-neutral': 'light-dark(#F5F0F1, #2C2832)',
  '--pl-queue': 'light-dark(#FAF7F7, #1C1920)',
  '--pl-archive': 'light-dark(#1F7A47, #5CCB8C)',
  '--pl-snooze': 'light-dark(#A96A05, #F2BC57)',
  '--pl-on-swipe': 'light-dark(#FFFFFF, #17151A)',
  '--pl-sky': 'light-dark(#F9D9CB, #251F33)',
  '--pl-sky-low': 'light-dark(#FCEBDD, #37293F)',
  '--pl-hill': 'light-dark(#E4A893, #3D2D4A)',
  '--pl-house-1': 'light-dark(#8D3B3B, #5C3E5F)',
  '--pl-house-2': 'light-dark(#6B2F41, #41304F)',
  '--pl-roof': 'light-dark(#45202F, #8A5A74)',
  '--pl-ground': 'light-dark(#45202F, #120E19)',
  '--pl-window': 'light-dark(#5A2A3B, #2A2039)',
  '--pl-lit': '#FFCE6B',
  '--pl-moon': 'light-dark(#FFF6EC, #F6E7D0)',
} as CSSProperties;

const arrive = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(10px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});
const glow = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(0.4)'},
  to: {opacity: 1, transform: 'scale(1)'},
});

const s = stylex.create({
  page: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- top bar ----
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
    height: 60,
    boxSizing: 'border-box',
    paddingInline: {default: 20, [NARROW]: 16},
  },
  tiny: {
    display: {default: 'none', [NARROW]: 'block'},
    width: 78,
    height: 14,
    flexShrink: 0,
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  brand: {flexGrow: 1, fontSize: 16, lineHeight: '24px', fontWeight: 650},
  left: {
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- frame ----
  frame: {display: 'flex', flexGrow: 1, minHeight: 0},
  queue: {
    display: {default: 'flex', [NARROW]: 'none'},
    flexDirection: 'column',
    width: 340,
    flexShrink: 0,
    marginInlineStart: 12,
    marginBlockEnd: 12,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: 'var(--pl-queue)',
  },
  rows: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    margin: 0,
    padding: 8,
    listStyle: 'none',
  },
  row: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 9,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowTop: {display: 'flex', alignItems: 'baseline', gap: 8},
  rowFrom: {
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
  },
  rowTime: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  rowSubject: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  sceneSmall: {display: 'block', flexShrink: 0, width: '100%', height: 190},

  // ---- email ----
  reader: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
  },
  under: {
    position: 'absolute',
    insetBlockStart: 0,
    insetBlockEnd: 0,
    insetInline: 12,
    display: 'flex',
    alignItems: 'center',
    borderRadius: 20,
    paddingInline: 28,
    color: 'var(--pl-on-swipe)',
    fontSize: 18,
    fontWeight: 650,
    gap: 10,
  },
  underArchive: {backgroundColor: 'var(--pl-archive)', justifyContent: 'flex-start'},
  underSnooze: {backgroundColor: 'var(--pl-snooze)', justifyContent: 'flex-end'},
  stage: {position: 'relative', flexGrow: 1, minHeight: 0},
  sheet: {
    position: 'absolute',
    inset: 0,
    overflowY: 'auto',
    backgroundColor: 'var(--color-background-body)',
    touchAction: 'pan-y',
  },
  sheetHeld: {borderRadius: 20, boxShadow: 'var(--shadow-high)', userSelect: 'none'},
  sheetEase: {
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '170ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0, 0.6, 1)',
  },
  letter: {
    maxWidth: 640,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 20},
    paddingBlockStart: {default: 'min(11vh, 104px)', [NARROW]: 16},
    paddingBlockEnd: 48,
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '220ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  subject: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [NARROW]: 27},
    lineHeight: {default: '42px', [NARROW]: '34px'},
    fontWeight: 680,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
    outline: 'none',
  },
  sender: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBlockStart: 20,
    marginBlockEnd: 28,
  },
  senderText: {flexGrow: 1, minWidth: 0},
  senderName: {fontSize: 16, lineHeight: '22px', fontWeight: 600},
  senderMail: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  prose: {
    margin: 0,
    marginBlockEnd: 18,
    fontSize: 18,
    lineHeight: '30px',
    textWrap: 'pretty',
  },
  file: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 12,
    maxWidth: '100%',
    boxSizing: 'border-box',
    marginBlockStart: 8,
    paddingBlock: 12,
    paddingInlineStart: 14,
    paddingInlineEnd: 20,
    borderRadius: 14,
    backgroundColor: 'var(--color-neutral)',
  },
  fileName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  fileSize: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- dock ----
  dock: {
    flexShrink: 0,
    width: '100%',
    maxWidth: 640,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16},
    paddingBlockEnd: {default: 32, [NARROW]: 20},
    paddingBlockStart: 8,
  },
  acts: {display: 'flex', gap: 10},
  act: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 52,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'var(--color-neutral)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    filter: {default: 'none', ':hover': {default: 'none', [HOVER]: 'brightness(0.96)'}},
    transform: {default: 'none', ':active': 'scale(0.975)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '100ms', [REDUCED]: '0ms'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  actMain: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  key: {
    display: {default: 'inline-block', [NARROW]: 'none'},
    fontSize: 14,
    fontWeight: 500,
    opacity: 0.72,
  },
  options: {display: 'flex', gap: 10, flexDirection: {default: 'row', [NARROW]: 'column'}},
  option: {
    flexGrow: 1,
    flexBasis: {default: 0, [NARROW]: 'auto'},
    display: 'flex',
    flexDirection: {default: 'column', [NARROW]: 'row'},
    justifyContent: {default: 'center', [NARROW]: 'space-between'},
    alignItems: {default: 'flex-start', [NARROW]: 'center'},
    minHeight: {default: 64, [NARROW]: 52},
    paddingInline: 16,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {
      default: 'var(--color-neutral)',
      ':hover': {default: 'var(--color-neutral)', [HOVER]: 'var(--color-accent-muted)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  optionWhen: {
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 400,
    color: 'var(--color-text-secondary)',
  },
  dockHead: {display: 'flex', alignItems: 'center', marginBlockEnd: 10, minHeight: 32},
  dockTitle: {flexGrow: 1, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  quick: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockEnd: 12},
  send: {display: 'flex', justifyContent: 'flex-end', marginBlockStart: 12},

  // ---- last action ----
  last: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 32,
    marginBlockEnd: 10,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  lastText: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  // ---- zero ----
  zero: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    overflowY: 'auto',
    backgroundColor: 'var(--pl-sky)',
    backgroundImage: 'linear-gradient(var(--pl-sky), var(--pl-sky-low) 62%)',
  },
  zeroText: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    paddingInline: 24,
    paddingBlock: 40,
    textAlign: 'center',
    animationName: {default: arrive, [REDUCED]: 'none'},
    animationDuration: '420ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  zeroTitle: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 64, [NARROW]: 42},
    lineHeight: {default: '70px', [NARROW]: '48px'},
    fontWeight: 700,
    letterSpacing: '-0.035em',
    outline: 'none',
  },
  zeroSub: {
    margin: 0,
    marginBlockStart: 12,
    maxWidth: 460,
    fontSize: 18,
    lineHeight: '28px',
    textWrap: 'balance',
  },
  zeroActs: {display: 'flex', gap: 10, marginBlockStart: 24},
  scene: {display: 'block', flexShrink: 0, width: '100%', height: {default: 380, [NARROW]: 300}},
  halo: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {default: glow, [REDUCED]: 'none'},
    animationDuration: '600ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  pane: {
    transitionProperty: 'fill',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
  },
});

// ============= STREET =============

/** One window per email. Drawn left to right, lit in the order you work. */
const WINDOWS = [
  [71, 118],
  [93, 118],
  [142, 98],
  [142, 126],
  [196, 112],
  [220, 112],
  [282, 104],
  [282, 130],
];
const LIGHT_ORDER = [2, 5, 0, 6, 3, 1, 7, 4];

function Street({cleared, isWide}: {cleared: number; isWide?: boolean}) {
  const isDone = cleared >= WINDOWS.length;
  return (
    <svg
      viewBox="0 0 340 190"
      preserveAspectRatio={isWide ? 'xMidYMax meet' : 'xMidYMax slice'}
      role="img"
      aria-label={\`\${cleared} of \${WINDOWS.length} windows lit\`}
      overflow="visible"
      {...stylex.props(isWide ? s.scene : s.sceneSmall)}>
      {!isWide && <rect width="340" height="190" fill="var(--pl-sky)" />}
      {!isWide && <circle cx="292" cy="42" r="15" fill="var(--pl-moon)" />}
      <path
        d="M-1200 150 C-700 150 -300 168 -120 160 S30 108 90 112 S190 146 250 122 S400 132 520 150 S900 166 1600 140 V190 H-1200 Z"
        fill="var(--pl-hill)"
      />
      {/* houses */}
      <path d="M58 98h48v78H58z" fill="var(--pl-house-1)" />
      <path d="M52 100 82 74l30 26z" fill="var(--pl-roof)" />
      <path d="M124 78h36v98h-36z" fill="var(--pl-house-2)" />
      <path d="M124 82V64l36 14v4z" fill="var(--pl-roof)" />
      <path d="M182 92h52v84h-52z" fill="var(--pl-house-1)" />
      <path d="M176 94h64l-10-16h-44z" fill="var(--pl-roof)" />
      <path d="M218 66h9v14h-9z" fill="var(--pl-roof)" />
      <path d="M264 86h36v90h-36z" fill="var(--pl-house-2)" />
      <path d="m259 88 23-26 23 26z" fill="var(--pl-roof)" />
      {/* doors */}
      <path d="M76 176v-20a6 6 0 0 1 12 0v20z" fill="var(--pl-ground)" />
      <path d="M202 176v-22h13v22z" fill="var(--pl-ground)" />
      {WINDOWS.map(([x, y], i) => {
        const isLit = LIGHT_ORDER.indexOf(i) < cleared;
        return (
          <g key={\`\${x}-\${y}\`}>
            <rect
              x={x - 6}
              y={y - 8}
              width="12"
              height="16"
              rx="1.5"
              fill={isLit ? 'var(--pl-lit)' : 'var(--pl-window)'}
              {...stylex.props(s.pane)}
            />
            <path
              d={\`M\${x} \${y - 8}v16M\${x - 6} \${y}h12\`}
              stroke="var(--pl-ground)"
              strokeWidth="1.2"
              opacity={isLit ? 0.55 : 0.8}
            />
          </g>
        );
      })}
      {/* lamp */}
      {isDone && (
        <circle cx="30" cy="104" r="30" fill="var(--pl-lit)" opacity="0.28" {...stylex.props(s.halo)} />
      )}
      <path d="M28.6 112h2.8v64h-2.8z" fill="var(--pl-ground)" />
      <path d="M25 172h10v5H25zM23.5 95h13l-2.5 17h-8z" fill="var(--pl-ground)" />
      <path
        d="M26 97.5h8l-1.7 12h-4.6z"
        fill={isDone ? 'var(--pl-lit)' : 'var(--pl-window)'}
        {...stylex.props(s.pane)}
      />
      <path d="M22.5 95 30 88l7.5 7z" fill="var(--pl-ground)" />
      <path d="M-1200 176H1600v40H-1200z" fill="var(--pl-ground)" />
    </svg>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8.5" fill="var(--color-accent)" />
      <path d="M8.5 10 14 5.5 19.5 10z" fill="var(--color-on-accent)" />
      <path d="M9.5 11.5h9L17 18h-6z" fill="var(--color-on-accent)" opacity="0.72" />
      <path d="M13 18h2v5h-2z" fill="var(--color-on-accent)" />
    </svg>
  );
}

// ============= PAGE =============

const SWIPE_AT = 96;

export default function InboxZeroTriage() {
  const isNarrow = useMediaQuery('(max-width: 860px)');
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentId, setCurrentId] = useState(EMAILS[0].id);
  const [dock, setDock] = useState<Dock>('actions');
  const [draft, setDraft] = useState('');
  const [drag, setDrag] = useState(0);
  const [isHeld, setIsHeld] = useState(false);
  const [exit, setExit] = useState<0 | 1 | -1>(0);
  const startRef = useRef<{x: number; y: number; isLocked: boolean} | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const done = new Set(steps.map(step => step.id));
  const open = EMAILS.filter(email => !done.has(email.id));
  const email = open.find(item => item.id === currentId) ?? open[0];
  const last = steps[steps.length - 1];
  const lastEmail = last && EMAILS.find(item => item.id === last.id);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const settle = useCallback(
    (outcome: Outcome) => {
      if (!email || exit !== 0) return;
      const at = open.findIndex(item => item.id === email.id);
      const next = open[at + 1] ?? open[at - 1];
      setExit(outcome.kind === 'snoozed' ? -1 : 1);
      setIsHeld(false);
      setDock('actions');
      timerRef.current = window.setTimeout(() => {
        setSteps(prev => [...prev, {id: email.id, outcome}]);
        if (next) setCurrentId(next.id);
        setDraft('');
        setDrag(0);
        setExit(0);
      }, 170);
    },
    [email, exit, open],
  );

  const undo = useCallback(() => {
    const step = steps[steps.length - 1];
    if (!step || exit !== 0) return;
    setSteps(prev => prev.slice(0, -1));
    setCurrentId(step.id);
    setDock('actions');
    if (step.outcome.kind === 'replied') setDraft(step.outcome.text);
  }, [exit, steps]);

  const move = useCallback(
    (by: number) => {
      if (!email) return;
      const at = open.findIndex(item => item.id === email.id);
      const next = open[at + by];
      if (!next) return;
      setCurrentId(next.id);
      setDock('actions');
      setDraft('');
    },
    [email, open],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (event.key === 'Escape') {
        setDock('actions');
        return;
      }
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const key = event.key.toLowerCase();
      if (key === 'z') undo();
      else if (!email) return;
      else if (dock === 'snooze' && /^[123]$/.test(key)) {
        settle({kind: 'snoozed', when: SNOOZES[Number(key) - 1].when});
      } else if (key === 'e') settle({kind: 'archived'});
      else if (key === 's') setDock('snooze');
      else if (key === 'r') {
        event.preventDefault();
        setDock('reply');
      } else if (key === 'j') move(1);
      else if (key === 'k') move(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dock, email, move, settle, undo]);

  const isEmpty = !email;
  useEffect(() => {
    if (isEmpty) titleRef.current?.focus();
  }, [isEmpty]);

  // Swipe: right archives, left opens the snooze choices.
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isNarrow && event.pointerType !== 'touch') return;
    startRef.current = {x: event.clientX, y: event.clientY, isLocked: false};
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.isLocked) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        startRef.current = null;
        return;
      }
      start.isLocked = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsHeld(true);
    }
    setDrag(dx);
  };
  const onUp = () => {
    const wasLocked = startRef.current?.isLocked;
    startRef.current = null;
    if (!wasLocked) return;
    setIsHeld(false);
    if (drag > SWIPE_AT) {
      settle({kind: 'archived'});
      return;
    }
    if (drag < -SWIPE_AT) setDock('snooze');
    setDrag(0);
  };

  const shift =
    exit !== 0 ? \`translateX(\${exit * 105}%)\` : drag !== 0 ? \`translateX(\${drag}px)\` : 'none';
  const isFading = exit !== 0 && !isNarrow;

  const counts = {
    archived: steps.filter(step => step.outcome.kind === 'archived').length,
    snoozed: steps.filter(step => step.outcome.kind === 'snoozed').length,
    replied: steps.filter(step => step.outcome.kind === 'replied').length,
  };
  const summary = [
    counts.archived && \`archived \${counts.archived}\`,
    counts.replied && \`replied to \${counts.replied}\`,
    counts.snoozed && \`snoozed \${counts.snoozed} for later\`,
  ].filter(Boolean) as string[];
  const sentence =
    summary.length > 1
      ? \`\${summary.slice(0, -1).join(', ')} and \${summary[summary.length - 1]}\`
      : summary[0]?.replace(/ (\\d+)/, ' all $1');

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <header
        {...stylex.props(s.bar)}
        style={isEmpty ? {backgroundColor: 'var(--pl-sky)'} : undefined}>
        <Mark />
        <span {...stylex.props(s.brand)}>Postlight</span>
        {!isEmpty && (
          <svg viewBox="0 0 78 14" aria-hidden="true" {...stylex.props(s.tiny)}>
            {EMAILS.map((item, i) => (
              <rect
                key={item.id}
                x={i * 10}
                width="7"
                height="14"
                rx="1.5"
                fill={i < steps.length ? 'var(--color-accent)' : 'var(--color-border-emphasized)'}
              />
            ))}
          </svg>
        )}
        <span role="status" {...stylex.props(s.left)}>
          {isEmpty ? 'Nothing left' : \`\${open.length} left\`}
        </span>
      </header>

      {isEmpty ? (
        <main {...stylex.props(s.zero)}>
          <div {...stylex.props(s.zeroText)}>
            <h1 ref={titleRef} tabIndex={-1} {...stylex.props(s.zeroTitle)}>
              Inbox zero
            </h1>
            <p {...stylex.props(s.zeroSub)}>
              You {sentence}.
              <br />
              Go outside.
            </p>
            <div {...stylex.props(s.zeroActs)}>
              <Button
                label="Undo last"
                size="lg"
                variant="ghost"
                icon={<Icon icon={Undo2Icon} size="sm" />}
                onClick={undo}
              />
              <Button
                label="Start again"
                size="lg"
                variant="primary"
                onClick={() => {
                  setSteps([]);
                  setCurrentId(EMAILS[0].id);
                }}
              />
            </div>
          </div>
          <Street cleared={steps.length} isWide />
        </main>
      ) : (
        <div {...stylex.props(s.frame)}>
          <nav aria-label="Queue" {...stylex.props(s.queue)}>
            <ul {...stylex.props(s.rows)}>
              {open.map(item => {
                const isOn = item.id === email.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={isOn ? 'true' : undefined}
                      onClick={() => {
                        setCurrentId(item.id);
                        setDock('actions');
                        setDraft('');
                      }}
                      {...stylex.props(s.row, isOn && s.rowOn)}>
                      <span {...stylex.props(s.rowTop)}>
                        <span {...stylex.props(s.rowFrom)}>{item.from}</span>
                        <span {...stylex.props(s.rowTime)}>{item.time}</span>
                      </span>
                      <div {...stylex.props(s.rowSubject)}>{item.subject}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Street cleared={steps.length} />
          </nav>

          <main {...stylex.props(s.reader)}>
            <div {...stylex.props(s.stage)} style={{overflow: 'hidden'}}>
              {isNarrow && (drag > 0 || exit === 1) && (
                <div {...stylex.props(s.under, s.underArchive)}>
                  <Icon icon={ArchiveIcon} size="md" color="inherit" />
                  Archive
                </div>
              )}
              {isNarrow && (drag < 0 || exit === -1) && (
                <div {...stylex.props(s.under, s.underSnooze)}>
                  Snooze
                  <Icon icon={ClockIcon} size="md" color="inherit" />
                </div>
              )}
              <div
                key={email.id}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                style={{
                  transform: isFading ? \`translateX(\${exit * 48}px)\` : shift,
                  opacity: isFading ? 0 : 1,
                }}
                {...stylex.props(s.sheet, isHeld ? s.sheetHeld : s.sheetEase)}>
                <article {...stylex.props(s.letter)}>
                  <h1 {...stylex.props(s.subject)}>{email.subject}</h1>
                  <div {...stylex.props(s.sender)}>
                    <Avatar name={email.from} size={40} />
                    <div {...stylex.props(s.senderText)}>
                      <div {...stylex.props(s.senderName)}>{email.from}</div>
                      <div {...stylex.props(s.senderMail)}>{email.address}</div>
                    </div>
                    <span {...stylex.props(s.rowTime)}>{email.time}</span>
                  </div>
                  {email.body.map(line => (
                    <p key={line} {...stylex.props(s.prose)}>
                      {line}
                    </p>
                  ))}
                  {email.file && (
                    <div {...stylex.props(s.file)}>
                      <Icon icon={FileTextIcon} size="md" color="accent" />
                      <div>
                        <div {...stylex.props(s.fileName)}>{email.file.name}</div>
                        <div {...stylex.props(s.fileSize)}>{email.file.size}</div>
                      </div>
                    </div>
                  )}
                </article>
              </div>
            </div>

            <div {...stylex.props(s.dock)}>
              {dock === 'actions' && last && lastEmail && (
                <div role="status" {...stylex.props(s.last)}>
                  <span {...stylex.props(s.lastText)}>
                    {describe(last.outcome)}: {lastEmail.subject}
                  </span>
                  <Button label="Undo" size="sm" variant="ghost" onClick={undo}>
                    {isNarrow ? 'Undo' : 'Undo\\u2002Z'}
                  </Button>
                </div>
              )}

              {dock === 'actions' && (
                <div {...stylex.props(s.acts)}>
                  <button
                    type="button"
                    aria-keyshortcuts="r"
                    onClick={() => setDock('reply')}
                    {...stylex.props(s.act)}>
                    <Icon icon={ReplyIcon} size="sm" color="inherit" />
                    Reply
                    <span aria-hidden="true" {...stylex.props(s.key)}>
                      R
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-keyshortcuts="s"
                    onClick={() => setDock('snooze')}
                    {...stylex.props(s.act)}>
                    <Icon icon={ClockIcon} size="sm" color="inherit" />
                    Snooze
                    <span aria-hidden="true" {...stylex.props(s.key)}>
                      S
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-keyshortcuts="e"
                    onClick={() => settle({kind: 'archived'})}
                    {...stylex.props(s.act, s.actMain)}>
                    <Icon icon={ArchiveIcon} size="sm" color="inherit" />
                    Archive
                    <span aria-hidden="true" {...stylex.props(s.key)}>
                      E
                    </span>
                  </button>
                </div>
              )}

              {dock === 'snooze' && (
                <div>
                  <div {...stylex.props(s.dockHead)}>
                    <span {...stylex.props(s.dockTitle)}>Bring it back</span>
                    <IconButton
                      label="Cancel"
                      variant="ghost"
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={() => setDock('actions')}
                    />
                  </div>
                  <div {...stylex.props(s.options)}>
                    {SNOOZES.map((choice, i) => (
                      <button
                        key={choice.id}
                        type="button"
                        aria-keyshortcuts={String(i + 1)}
                        onClick={() => settle({kind: 'snoozed', when: choice.when})}
                        {...stylex.props(s.option)}>
                        <span>
                          {choice.label}{' '}
                          <span aria-hidden="true" {...stylex.props(s.key)}>
                            {i + 1}
                          </span>
                        </span>
                        <span {...stylex.props(s.optionWhen)}>{choice.when}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {dock === 'reply' && (
                <div>
                  <div {...stylex.props(s.dockHead)}>
                    <span {...stylex.props(s.dockTitle)}>Reply to {email.from}</span>
                    <IconButton
                      label="Cancel"
                      variant="ghost"
                      icon={<Icon icon={XIcon} size="sm" />}
                      onClick={() => setDock('actions')}
                    />
                  </div>
                  {email.replies && (
                    <div {...stylex.props(s.quick)}>
                      {email.replies.map(text => (
                        <Button
                          key={text}
                          label={text}
                          variant="secondary"
                          onClick={() => setDraft(text)}
                        />
                      ))}
                    </div>
                  )}
                  <TextArea
                    label="Your reply"
                    isLabelHidden
                    hasAutoFocus
                    rows={3}
                    value={draft}
                    onChange={setDraft}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && draft.trim()) {
                        settle({kind: 'replied', text: draft});
                      }
                    }}
                    placeholder="Write a reply"
                  />
                  <div {...stylex.props(s.send)}>
                    <Button
                      label="Send and archive"
                      size="lg"
                      variant="primary"
                      isDisabled={!draft.trim()}
                      icon={<Icon icon={SendHorizontalIcon} size="sm" />}
                      endContent={isNarrow ? undefined : <Kbd keys="mod+enter" />}
                      onClick={() => settle({kind: 'replied', text: draft})}
                    />
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      )}
    </div>
  );
}
`;export{e as default};