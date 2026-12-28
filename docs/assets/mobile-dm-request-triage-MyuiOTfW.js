var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Foyer — DM Request Triage. Strangers wait at the door, one at a time.
 *
 * Frame: 60px header · three queues · the person at the door (portrait, trust
 *   facts, blurred message) · who's next · accept and decline in the thumb zone ·
 *   tab bar. A list mode sweeps several requests at once.
 * Responsive contract: the door card fills the column; from 480px up the column
 *   stays 430px wide and centered.
 * Container policy: one hero card for the current request, plain rows for lists.
 * Fixture policy: fifteen fixed requests. Counts, badge, chats and undo all come
 *   from each request's status.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  CalendarIcon,
  CheckIcon,
  EllipsisIcon,
  EyeIcon,
  InboxIcon,
  LayoutListIcon,
  MessageCircleIcon,
  RectangleVerticalIcon,
  SettingsIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';

const THEME = {
  '--brand': 'light-dark(#2A3FBF, #AAB7FF)',
  '--ring': 'light-dark(#2A3FBF, #AAB7FF)',
  '--color-accent': 'light-dark(#2A3FBF, #AAB7FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1450)',
  '--color-accent-muted': 'light-dark(rgba(42,63,191,0.12), rgba(170,183,255,0.18))',
  '--stage': 'color-mix(in srgb, #4C62E0 4%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #4C62E0 9%, var(--color-background-body))',
} as CSSProperties;

// ---------------------------------------------------------------------------
// PHONE STAGE — edge-to-edge on a phone, a hairlined 430px column on desktop.
// ---------------------------------------------------------------------------

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--page)',
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    WebkitFontSmoothing: 'antialiased',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  press: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.3,
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px) scale(0.97)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    minWidth: '44px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127,127,127,0.22)'},
    },
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time; a new one replaces the last, and each leaves on its own. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({id: seq.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function ToastDock({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.press, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TAB BAR
// ---------------------------------------------------------------------------

const tabStyles = stylex.create({
  bar: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    paddingInline: '8px',
    paddingBottom: 'env(safe-area-inset-bottom)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  tab: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    height: '60px',
    borderRadius: '14px',
    fontSize: '11px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--brand)'},
  badge: {
    position: 'absolute',
    top: '6px',
    insetInlineStart: 'calc(50% + 6px)',
    minWidth: '18px',
    height: '18px',
    paddingInline: '5px',
    borderRadius: '9px',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: '18px',
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
});

interface TabDef<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function TabBar<T extends string>({tabs, value, onChange}: {tabs: TabDef<T>[]; value: T; onChange: (id: T) => void}) {
  return (
    <nav aria-label="Sections" {...stylex.props(tabStyles.bar)}>
      {tabs.map(tab => {
        const isOn = tab.id === value;
        const badge = tab.badge ?? 0;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isOn ? 'page' : undefined}
            aria-label={badge > 0 ? \`\${tab.label}, \${badge} new\` : tab.label}
            {...stylex.props(shell.press, tabStyles.tab, isOn && tabStyles.tabOn)}
            onClick={() => onChange(tab.id)}>
            <Icon icon={tab.icon} size="md" />
            <span>{tab.label}</span>
            {badge > 0 && <span {...stylex.props(tabStyles.badge)}>{badge}</span>}
          </button>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Queue = 'people' | 'brands' | 'filtered';
type Status = 'waiting' | 'accepted' | 'declined' | 'blocked';

interface Request {
  id: string;
  name: string;
  handle: string;
  queue: Queue;
  mutuals: number;
  joined: number;
  via: string;
  message: string;
  when: string;
  look: [skin: string, hair: string, shirt: string, wall: string, style: 0 | 1 | 2 | 3 | 4];
}

const REQUESTS: Request[] = [
  {id: 'priya', name: 'Priya Raman', handle: 'priyar', queue: 'people', mutuals: 4, joined: 2019, via: 'You’re both in Type Nerds', message: 'Hi! We met at the letterpress workshop. I finally scanned those specimen sheets, want them?', when: '9:41 AM', look: ['#B9774F', '#2A1712', '#F2B53C', '#F4C9B6', 1]},
  {id: 'marcus', name: 'Marcus Webb', handle: 'mwebb', queue: 'people', mutuals: 2, joined: 2021, via: 'You’re both in Row 7 Book Club', message: 'Your talk notes were great. Would you be up for running them with our team in July?', when: '9:12 AM', look: ['#7A4A30', '#17100C', '#3E7C6B', '#BBD8CF', 2]},
  {id: 'dana', name: 'Dana Okafor', handle: 'danaok', queue: 'people', mutuals: 6, joined: 2018, via: 'Friends with Nadia and Grace', message: 'Nadia says you know the good ceramics studio. Is it the one on Fulton?', when: '8:30 AM', look: ['#5E3826', '#120C0A', '#E0637A', '#F1C6D0', 3]},
  {id: 'leo', name: 'Leo Tanaka', handle: 'leot', queue: 'people', mutuals: 1, joined: 2024, via: 'Friends with Hakim', message: 'yo is the desk you posted still for sale? can pick up today', when: 'Yesterday', look: ['#E3B48E', '#20160F', '#4D7DD1', '#C5D7F2', 0]},
  {id: 'sofia', name: 'Sofia Reyes', handle: 'sofiar', queue: 'people', mutuals: 3, joined: 2020, via: 'You’re both in Design Systems ATL', message: 'I’m putting together the August meetup. Would you do ten minutes on color tokens?', when: 'Yesterday', look: ['#D9A277', '#5B2F1A', '#7D5BC4', '#DACDF0', 1]},
  {id: 'jonas', name: 'Jonas Berg', handle: 'jberg', queue: 'people', mutuals: 0, joined: 2026, via: 'Nothing in common yet', message: 'Fast question, do you take commissions? I have a budget and need this by Friday.', when: 'Tue', look: ['#F0C9A8', '#C79A4B', '#5F6B78', '#D5DCE3', 0]},
  {id: 'amara', name: 'Amara Diallo', handle: 'amarad', queue: 'people', mutuals: 5, joined: 2017, via: 'Friends with Tomás and Ida', message: 'Trail run Saturday? Tomás said you might be in. Easy pace, coffee after.', when: 'Tue', look: ['#4F2E1F', '#1A110D', '#EF8A3C', '#F8D9BC', 3]},
  {id: 'chen', name: 'Chen Wei', handle: 'chenw', queue: 'people', mutuals: 2, joined: 2023, via: 'You’re both in Type Nerds', message: 'Your kerning post fixed my poster. Just wanted to say thank you!', when: 'Mon', look: ['#EBC19B', '#15100E', '#2F9C95', '#C2E6E2', 4]},
  {id: 'loam', name: 'Loamstead Coffee', handle: 'loamstead', queue: 'brands', mutuals: 0, joined: 2020, via: '18,000 followers', message: 'We’d love to send you our summer roast. No strings, just tell us what you think.', when: '10:05 AM', look: ['#FFFFFF', '#5C3A21', '#5C3A21', '#E9D7C3', 0]},
  {id: 'kite', name: 'Kite & Compass', handle: 'kitecompass', queue: 'brands', mutuals: 0, joined: 2019, via: '42,000 followers', message: 'We’re choosing photographers for our Olympic Peninsula trip in September.', when: 'Yesterday', look: ['#FFFFFF', '#1F6E8C', '#1F6E8C', '#C6E2EC', 1]},
  {id: 'pelican', name: 'Pelican Press', handle: 'pelicanpress', queue: 'brands', mutuals: 0, joined: 2016, via: '6,400 followers', message: 'Would you write 800 words on wayfinding for issue 12? We pay on acceptance.', when: 'Yesterday', look: ['#FFFFFF', '#B63E3E', '#B63E3E', '#F2CDC8', 2]},
  {id: 'orbit', name: 'Orbit Fitness', handle: 'orbitfit', queue: 'brands', mutuals: 0, joined: 2022, via: '11,000 followers', message: 'Get 40% off your first three months with your personal link.', when: 'Mon', look: ['#FFFFFF', '#5146B8', '#5146B8', '#D4D0F3', 3]},
  {id: 'prize', name: 'Winner Alert', handle: 'prizedesk94', queue: 'filtered', mutuals: 0, joined: 2026, via: 'Sent to 900 people today', message: 'You have been selected! Send a small release fee to claim your prize.', when: '7:02 AM', look: ['#D8DBE0', '#9AA2AD', '#7C8591', '#E3E6EA', 0]},
  {id: 'mia', name: 'Mia', handle: 'mia_mia_4821', queue: 'filtered', mutuals: 0, joined: 2026, via: 'Sent to 340 people today', message: 'i made $3k this week from my phone lol ask me how', when: 'Yesterday', look: ['#D8DBE0', '#9AA2AD', '#7C8591', '#E3E6EA', 1]},
  {id: 'verify', name: 'Support Team', handle: 'acct_verify_hq', queue: 'filtered', mutuals: 0, joined: 2026, via: 'Not a real support account', message: 'Your account will be closed in 24 hours. Confirm your password here.', when: 'Yesterday', look: ['#D8DBE0', '#9AA2AD', '#7C8591', '#E3E6EA', 0]},
];

const CHATS = [
  {id: 'nadia', name: 'Nadia Osei', line: 'Sketches are in the shared folder', when: '10:05 AM', look: ['#6B4129', '#1A1210', '#2F9C95', '#C2E6E2', 3]},
  {id: 'tomas', name: 'Tomás Rivera', line: 'That kerning talk was so good', when: 'Yesterday', look: ['#D19B70', '#2A1A12', '#4D7DD1', '#C5D7F2', 0]},
  {id: 'grace', name: 'Grace Park', line: 'Sending the invoice tomorrow', when: 'Tue', look: ['#EBC19B', '#1B1210', '#E0637A', '#F1C6D0', 1]},
  {id: 'hakim', name: 'Hakim Bello', line: 'Trail run Saturday at 8?', when: 'Mon', look: ['#5A3625', '#120C0A', '#EF8A3C', '#F8D9BC', 2]},
] satisfies {id: string; name: string; line: string; when: string; look: Request['look']}[];

const QUEUE_LABEL: Record<Queue, string> = {people: 'People', brands: 'Brands', filtered: 'Filtered'};
const firstName = (name: string) => name.split(' ')[0];

// ---------------------------------------------------------------------------
// PORTRAITS — drawn from five parameters, no photos.
// ---------------------------------------------------------------------------

function Portrait({look, isBrand = false}: {look: Request['look']; isBrand?: boolean}) {
  const [skin, hair, shirt, wall, style] = look;
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={{display: 'block', width: '100%', height: '100%'}}>
      <rect width="100" height="100" fill={wall} />
      {isBrand ? (
        <g fill={hair}>
          {style === 0 && <path d="M26 42h40v16a20 20 0 0 1-40 0Zm42 4h6a9 9 0 0 1 0 18h-7v-7h6a3 3 0 0 0 0-5h-5ZM36 34c-5-6 5-8 0-15h6c5 7-5 9 0 15Zm14 0c-5-6 5-8 0-15h6c5 7-5 9 0 15Z" />}
          {style === 1 && <path d="M50 16 78 46 50 84 22 46Zm0 13L34 46h16Zm0 40V46h17Z" fillRule="evenodd" />}
          {style === 2 && <path d="M24 74c0-34 12-50 30-50 9 0 14 6 14 12l16 6-16 4c-4 18-20 28-44 28Zm33-38a3.5 3.5 0 1 0 .1 0Z" fillRule="evenodd" />}
          {style === 3 && <path d="M50 22a28 28 0 1 0 28 28h-9a19 19 0 1 1-19-19Zm20-2a9 9 0 1 0 .1 0ZM50 41a9 9 0 1 0 .1 0Z" />}
        </g>
      ) : (
        <>
          {style === 1 && <path d="M24 46c0-20 10-32 26-32s26 12 26 32c0 16 2 24 6 34H18c4-10 6-18 6-34Z" fill={hair} />}
          {style === 3 && <circle cx="50" cy="38" r="29" fill={hair} />}
          <path d="M14 100c2-20 16-28 36-28s34 8 36 28Z" fill={shirt} />
          <path d="M41 60h18v13c0 6-4 9-9 9s-9-3-9-9Z" fill={skin} />
          <path d="M41 66c5 5 13 5 18 0v4c-5 5-13 5-18 0Z" fill="#000" opacity="0.14" />
          <rect x="31" y="26" width="38" height="42" rx="18" fill={skin} />
          {style === 0 && <path d="M29 42c-2-18 8-26 22-26 13 0 22 8 20 26-3-8-8-12-14-13-10 0-20 0-24 3-2 2-3 5-4 10Z" fill={hair} />}
          {style === 1 && <path d="M30 44c0-16 6-24 22-25 12 1 18 9 18 25-6-4-12-9-16-15-5 7-14 12-24 15Z" fill={hair} />}
          {style === 2 && (
            <>
              <path d="M31 38c-1-14 8-20 19-20s20 6 19 20c-4-6-10-8-19-8s-15 2-19 8Z" fill={hair} />
              <path d="M31 48c1 16 8 22 19 22s18-6 19-22c-2 6-6 8-10 8H41c-4 0-8-2-10-8Z" fill={hair} />
            </>
          )}
          {style === 3 && <path d="M31 40c1-9 8-14 19-14s18 5 19 14c-6-4-12-5-19-5s-13 1-19 5Z" fill={hair} />}
          {style === 4 && (
            <>
              <path d="M28 52V38c0-14 9-22 22-22s22 8 22 22v14h-5V40H33v12Z" fill={hair} />
              <g fill="none" stroke="#17120F" strokeWidth="2">
                <circle cx="42" cy="49" r="6.5" />
                <circle cx="58" cy="49" r="6.5" />
                <path d="M48.5 49h3" />
              </g>
            </>
          )}
          <circle cx="42.5" cy="48.5" r="2.2" fill="#17120F" />
          <circle cx="57.5" cy="48.5" r="2.2" fill="#17120F" />
          <path d="M43 58.500c4 4 10 4 14 0" fill="none" stroke={style === 2 ? skin : '#17120F'} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

const face = stylex.create({
  round: {flexShrink: 0, overflow: 'hidden', borderRadius: '50%'},
  square: {borderRadius: '28%'},
});

function Face({look, isBrand, size}: {look: Request['look']; isBrand?: boolean; size: number}) {
  return (
    <span {...stylex.props(face.round, isBrand && face.square)} style={{width: size, height: size}}>
      <Portrait look={look} isBrand={isBrand} />
    </span>
  );
}

// ---------------------------------------------------------------------------
// DOOR CARD
// ---------------------------------------------------------------------------

const door = stylex.create({
  slot: {position: 'relative', marginInline: '12px', touchAction: 'pan-y', userSelect: 'none'},
  card: {
    position: 'relative',
    borderRadius: '30px',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border), var(--shadow-med)',
  },
  settle: {
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '280ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  arrive: {
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(18px) scale(0.96)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '320ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  photo: {position: 'relative', height: '212px', overflow: 'hidden'},
  photoArt: {position: 'absolute', insetInlineStart: 'calc(50% - 118px)', width: '236px', top: '4px'},
  stamp: {
    position: 'absolute',
    top: '20px',
    paddingInline: '16px',
    height: '40px',
    lineHeight: '40px',
    borderRadius: '20px',
    fontSize: '17px',
    fontWeight: 700,
    color: '#FFFFFF',
  },
  stampYes: {insetInlineStart: '20px', backgroundColor: '#17803D'},
  stampNo: {insetInlineEnd: '20px', backgroundColor: '#B3261E'},
  menu: {
    position: 'absolute',
    top: '12px',
    insetInlineEnd: '12px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-background-popover)',
  },
  menuBtn: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderRadius: '22px'},
  body: {padding: '18px', paddingTop: '16px'},
  name: {fontSize: '26px', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.15},
  handle: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  facts: {display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px'},
  fact: {display: 'flex', alignItems: 'center', gap: '10px', fontSize: '15px'},
  good: {color: 'var(--color-text-success)'},
  warn: {color: 'var(--color-text-warning)'},
  message: {
    position: 'relative',
    width: '100%',
    marginTop: '16px',
    padding: '14px',
    paddingInline: '16px',
    borderRadius: '20px',
    borderEndStartRadius: '6px',
    backgroundColor: 'var(--color-background-muted)',
    minHeight: '92px',
  },
  words: {
    display: 'block',
    fontSize: '16px',
    lineHeight: 1.45,
    transitionProperty: 'filter',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  blurred: {filter: 'blur(6px)', opacity: 0.7},
  peek: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  peekPill: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '40px',
    paddingInline: '16px',
    borderRadius: '20px',
    fontSize: '15px',
    fontWeight: 600,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-low)',
  },
});

function Trust({request}: {request: Request}) {
  const isNew = request.joined >= 2026;
  const isPerson = request.queue === 'people';
  const connection = request.mutuals > 0 ? \`\${request.mutuals} friend\${request.mutuals === 1 ? '' : 's'} in common\` : 'No friends in common';
  return (
    <div {...stylex.props(door.facts)}>
      {isPerson && (
        <div {...stylex.props(door.fact)}>
          <Icon icon={UsersIcon} size="sm" color="secondary" />
          <span {...stylex.props(request.mutuals > 0 ? door.good : door.warn)}>{connection}</span>
        </div>
      )}
      {(!isPerson || request.mutuals > 0) && (
        <div {...stylex.props(door.fact)}>
          <Icon icon={isPerson ? MessageCircleIcon : UsersIcon} size="sm" color="secondary" />
          {request.via}
        </div>
      )}
      <div {...stylex.props(door.fact)}>
        <Icon icon={CalendarIcon} size="sm" color="secondary" />
        <span {...stylex.props(isNew && door.warn)}>{isNew ? 'New account, joined this year' : \`Joined in \${request.joined}\`}</span>
      </div>
    </div>
  );
}

function DoorCard({
  request,
  isPeeked,
  onPeek,
  onDecide,
  onBlock,
}: {
  request: Request;
  isPeeked: boolean;
  onPeek: () => void;
  onDecide: (status: Status) => void;
  onBlock: () => void;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef<{x: number; id: number} | null>(null);
  const isBrand = request.queue === 'brands';
  const down = (event: PointerEvent<HTMLDivElement>) => {
    start.current = {x: event.clientX, id: event.pointerId};
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current == null) return;
    const next = event.clientX - start.current.x;
    if (Math.abs(next) > 8 && !event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (Math.abs(next) > 8 || dx !== 0) setDx(next);
  };
  const up = () => {
    start.current = null;
    if (dx > 110) onDecide('accepted');
    else if (dx < -110) onDecide('declined');
    else setDx(0);
  };
  const isDragging = dx !== 0;
  return (
    <div {...stylex.props(door.slot, door.arrive)}>
      <div
        {...stylex.props(door.card, !isDragging && door.settle)}
        style={{transform: \`translateX(\${dx}px) rotate(\${dx / 26}deg)\`}}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          start.current = null;
          setDx(0);
        }}>
        <div {...stylex.props(door.photo)} style={{backgroundColor: request.look[3]}}>
          <div {...stylex.props(door.photoArt)}>
            <Portrait look={request.look} isBrand={isBrand} />
          </div>
          {dx > 30 && <span {...stylex.props(door.stamp, door.stampYes)}>Accept</span>}
          {dx < -30 && <span {...stylex.props(door.stamp, door.stampNo)}>Decline</span>}
          <span {...stylex.props(door.menu)} onPointerDown={event => event.stopPropagation()}>
            <DropdownMenu
              alignment="end"
              menuWidth={200}
              renderTrigger={trigger => (
                <button
                  type="button"
                  aria-label={\`More about \${request.name}\`}
                  {...trigger}
                  {...stylex.props(shell.press, door.menuBtn)}>
                  <Icon icon={EllipsisIcon} size="md" />
                </button>
              )}
              items={[
                {label: 'Decide later', onClick: () => onDecide('waiting')},
                {label: \`Block \${firstName(request.name)}\`, variant: 'destructive', onClick: onBlock},
              ]}
            />
          </span>
        </div>
        <div {...stylex.props(door.body)}>
          <div {...stylex.props(door.name)}>{request.name}</div>
          <div {...stylex.props(door.handle)}>
            @{request.handle}, {request.when}
          </div>
          <Trust request={request} />
          <div {...stylex.props(door.message)}>
            <span aria-hidden={!isPeeked} {...stylex.props(door.words, !isPeeked && door.blurred)}>
              {request.message}
            </span>
            {!isPeeked && (
              <button type="button" {...stylex.props(shell.press, door.peek)} onClick={onPeek}>
                <span {...stylex.props(door.peekPill)}>
                  <Icon icon={EyeIcon} size="sm" />
                  Read without them knowing
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ROWS — the list mode and the chats tab share one anatomy.
// ---------------------------------------------------------------------------

const rows = stylex.create({
  list: {paddingInline: '12px', paddingBottom: '20px'},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    minHeight: '76px',
    paddingInline: '8px',
    borderBottomWidth: {default: '1px', ':last-child': 0},
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  pick: {display: 'flex', alignItems: 'center', gap: '14px', flexGrow: 1, minWidth: 0, minHeight: '76px'},
  copy: {flexGrow: 1, minWidth: 0},
  top: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px'},
  name: {fontSize: '16px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  when: {flexShrink: 0, fontSize: '13px', color: 'var(--color-text-secondary)'},
  line: {
    fontSize: '14px',
    lineHeight: 1.4,
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  fresh: {color: 'var(--brand)', fontWeight: 600},
  settings: {
    marginInline: '12px',
    paddingInline: '18px',
    borderRadius: '24px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  setting: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '80px',
    borderTopWidth: {default: '1px', ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
});

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

type TabId = 'requests' | 'chats' | 'settings';
const TITLES: Record<TabId, string> = {requests: 'At your door', chats: 'Chats', settings: 'Settings'};
const TAB_ICON: Record<TabId, LucideIcon> = {requests: InboxIcon, chats: MessageCircleIcon, settings: SettingsIcon};

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '60px', paddingInlineStart: '20px', paddingInlineEnd: '10px'},
  grow: {flexGrow: 1},
  segment: {paddingInline: '12px', paddingBottom: '12px', flexShrink: 0},
  next: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingInline: '20px',
    paddingBlock: '14px',
    fontSize: '14px',
    color: 'var(--color-text-secondary)',
  },
  line: {display: 'flex', paddingInlineStart: '8px'},
  waiting: {marginInlineStart: '-8px', borderRadius: '50%', boxShadow: '0 0 0 2px var(--stage)', overflow: 'hidden', display: 'flex'},
  waitingBrand: {borderRadius: '28%'},
  empty: {paddingTop: '96px', paddingInline: '24px'},
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    paddingBlock: '10px',
    paddingInline: '12px',
    backgroundColor: 'var(--color-background-surface)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
});

function FoyerMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <path d="M4 30V14a12 12 0 0 1 24 0v16Z" fill="var(--brand)" />
      <path d="M9 30V14a7 7 0 0 1 7-7v23Z" fill="var(--stage)" />
      <path d="M16 7l8 4v19h-8Z" fill="var(--brand)" />
      <circle cx="20" cy="20" r="1.6" fill="var(--stage)" />
    </svg>
  );
}

export default function MobileDmRequestTriageTemplate() {
  const [tab, setTab] = useState<TabId>('requests');
  const [queue, setQueue] = useState<Queue>('people');
  const [mode, setMode] = useState<'door' | 'list'>('door');
  const [order, setOrder] = useState(REQUESTS.map(r => r.id));
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [peeked, setPeeked] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [isBlurOn, setBlurOn] = useState(true);
  const [isFilterOn, setFilterOn] = useState(true);
  const [blocking, setBlocking] = useState<Request | null>(null);
  const [turn, setTurn] = useState(0);
  const {toast, show, clear} = useToast();

  const queueOf = (r: Request): Queue => (r.queue === 'filtered' && !isFilterOn ? 'people' : r.queue);
  const waiting = order
    .map(id => REQUESTS.find(r => r.id === id) as Request)
    .filter(r => (status[r.id] ?? 'waiting') === 'waiting');
  const inQueue = waiting.filter(r => queueOf(r) === queue);
  const count = (q: Queue) => waiting.filter(r => queueOf(r) === q).length;
  const current = inQueue[0];
  const accepted = REQUESTS.filter(r => status[r.id] === 'accepted');
  const isReadable = (id: string) => !isBlurOn || peeked.includes(id);
  const queues = (['people', 'brands', 'filtered'] as Queue[]).filter(q => q !== 'filtered' || isFilterOn);

  const resolve = (ids: string[], next: Status) => {
    const before = {status, order};
    setTurn(n => n + 1);
    setPicked([]);
    if (next === 'waiting') {
      setOrder([...order.filter(id => !ids.includes(id)), ...ids]);
      show('Moved to the back of the line', () => setOrder(before.order));
      return;
    }
    setStatus({...status, ...Object.fromEntries(ids.map(id => [id, next]))});
    const who = ids.length === 1 ? firstName(REQUESTS.find(r => r.id === ids[0])?.name ?? '') : \`\${ids.length} requests\`;
    const text = {accepted: ids.length === 1 ? \`\${who} is in your chats\` : \`\${who} accepted\`, declined: \`\${who} declined\`, blocked: \`\${who} blocked\`}[next];
    show(text, () => {
      setStatus(before.status);
      setTurn(n => n + 1);
    });
  };

  const requestsView = () => {
    if (current == null) {
      return (
        <div {...stylex.props(screen.empty)}>
          <EmptyState
            title={queue === 'people' ? 'Nobody’s waiting' : \`No \${queue} requests\`}
            description="New requests will knock here first."
          />
        </div>
      );
    }
    if (mode === 'list') {
      return (
        <div {...stylex.props(rows.list)}>
          {inQueue.map(r => (
            <div key={r.id} {...stylex.props(rows.row)}>
              <CheckboxInput
                label={\`Select \${r.name}\`}
                isLabelHidden
                value={picked.includes(r.id)}
                onChange={checked => setPicked(checked ? [...picked, r.id] : picked.filter(id => id !== r.id))}
              />
              <button
                type="button"
                {...stylex.props(shell.press, rows.pick)}
                onClick={() => {
                  setOrder([r.id, ...order.filter(id => id !== r.id)]);
                  setMode('door');
                  setTurn(n => n + 1);
                }}>
                <Face look={r.look} isBrand={r.queue === 'brands'} size={48} />
                <span {...stylex.props(rows.copy)}>
                  <span {...stylex.props(rows.top)}>
                    <span {...stylex.props(rows.name)}>{r.name}</span>
                    <span {...stylex.props(rows.when)}>{r.when}</span>
                  </span>
                  <div {...stylex.props(rows.line)}>
                    {r.joined >= 2026 ? 'New account' : \`Joined \${r.joined}\`}
                    {r.mutuals > 0 ? \`, \${r.mutuals} in common\` : ''}
                  </div>
                </span>
              </button>
            </div>
          ))}
        </div>
      );
    }
    return (
      <>
        <DoorCard
          key={\`\${current.id}-\${turn}\`}
          request={current}
          isPeeked={isReadable(current.id)}
          onPeek={() => setPeeked([...peeked, current.id])}
          onDecide={next => resolve([current.id], next)}
          onBlock={() => setBlocking(current)}
        />
        <div {...stylex.props(screen.next)}>
          {inQueue.length > 1 ? (
            <>
              <span {...stylex.props(screen.line)}>
                {inQueue.slice(1, 5).map(r => (
                  <span key={r.id} {...stylex.props(screen.waiting, r.queue === 'brands' && screen.waitingBrand)}>
                    <Face look={r.look} isBrand={r.queue === 'brands'} size={32} />
                  </span>
                ))}
              </span>
              {firstName(inQueue[1].name)} is next{inQueue.length > 2 ? \`, then \${inQueue.length - 2} more\` : ''}
            </>
          ) : (
            'Last one in line'
          )}
        </div>
      </>
    );
  };

  const hasDock = tab === 'requests' && current != null;
  const targets = mode === 'list' ? picked : current == null ? [] : [current.id];
  const suffix = mode === 'list' && picked.length > 0 ? \` \${picked.length}\` : '';

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <FoyerMark />
          <Heading level={1}>{TITLES[tab]}</Heading>
          <span {...stylex.props(screen.grow)} />
          {tab === 'requests' && (
            <IconButton
              label={mode === 'door' ? 'Show as a list' : 'Show one at a time'}
              variant="ghost"
              icon={<Icon icon={mode === 'door' ? LayoutListIcon : RectangleVerticalIcon} size="md" />}
              style={{width: 44, height: 44}}
              onClick={() => {
                setPicked([]);
                setMode(mode === 'door' ? 'list' : 'door');
              }}
            />
          )}
        </header>
        {tab === 'requests' && (
          <div {...stylex.props(screen.segment)}>
            <SegmentedControl
              label="Queue"
              layout="fill"
              size="lg"
              style={{height: 48}}
              value={queue}
              onChange={value => {
                setQueue(value as Queue);
                setPicked([]);
              }}>
              {queues.map(q => (
                <SegmentedControlItem key={q} value={q} label={\`\${QUEUE_LABEL[q]} \${count(q)}\`} style={{height: 44}} />
              ))}
            </SegmentedControl>
          </div>
        )}
        <div key={\`\${tab}-\${queue}-\${mode}\`} {...stylex.props(shell.scroll)}>
          {tab === 'requests' && requestsView()}
          {tab === 'chats' && (
            <div {...stylex.props(rows.list)}>
              {accepted.map(r => (
                <div key={r.id} {...stylex.props(rows.row)}>
                  <Face look={r.look} isBrand={r.queue === 'brands'} size={52} />
                  <span {...stylex.props(rows.copy)}>
                    <span {...stylex.props(rows.top)}>
                      <span {...stylex.props(rows.name)}>{r.name}</span>
                      <span {...stylex.props(rows.when, rows.fresh)}>Just let in</span>
                    </span>
                    <div {...stylex.props(rows.line)}>{r.message}</div>
                  </span>
                </div>
              ))}
              {CHATS.map(c => (
                <div key={c.id} {...stylex.props(rows.row)}>
                  <Face look={c.look} size={52} />
                  <span {...stylex.props(rows.copy)}>
                    <span {...stylex.props(rows.top)}>
                      <span {...stylex.props(rows.name)}>{c.name}</span>
                      <span {...stylex.props(rows.when)}>{c.when}</span>
                    </span>
                    <div {...stylex.props(rows.line)}>{c.line}</div>
                  </span>
                </div>
              ))}
            </div>
          )}
          {tab === 'settings' && (
            <div {...stylex.props(rows.settings)}>
              <div {...stylex.props(rows.setting)}>
                <Switch
                  label="Blur messages"
                  description="Nothing shows until you choose to read it"
                  labelPosition="start"
                  labelSpacing="spread"
                  width="100%"
                  value={isBlurOn}
                  onChange={setBlurOn}
                />
              </div>
              <div {...stylex.props(rows.setting)}>
                <Switch
                  label="Filter likely spam"
                  description="Keeps it out of your people queue and your badge"
                  labelPosition="start"
                  labelSpacing="spread"
                  width="100%"
                  value={isFilterOn}
                  onChange={on => {
                    setFilterOn(on);
                    if (!on && queue === 'filtered') setQueue('people');
                  }}
                />
              </div>
            </div>
          )}
        </div>
        <ToastDock toast={toast} bottom={hasDock ? 148 : 74} onClear={clear} />
        {hasDock && (
          <div {...stylex.props(screen.dock)}>
            <Button
              label={\`Decline\${suffix}\`}
              variant="secondary"
              isDisabled={targets.length === 0}
              icon={<Icon icon={XIcon} size="md" />}
              style={{height: 54, fontSize: 17}}
              onClick={() => resolve(targets, 'declined')}
            />
            <Button
              label={\`Accept\${suffix}\`}
              variant="primary"
              isDisabled={targets.length === 0}
              icon={<Icon icon={CheckIcon} size="md" />}
              style={{height: 54, fontSize: 17}}
              onClick={() => resolve(targets, 'accepted')}
            />
          </div>
        )}
        <TabBar<TabId>
          value={tab}
          onChange={setTab}
          tabs={(['requests', 'chats', 'settings'] as TabId[]).map(id => ({
            id,
            label: id === 'requests' ? 'Requests' : TITLES[id],
            icon: TAB_ICON[id],
            badge: id === 'requests' ? count('people') + count('brands') : id === 'chats' ? accepted.length : 0,
          }))}
        />
        <AlertDialog
          isOpen={blocking != null}
          onOpenChange={isOpen => !isOpen && setBlocking(null)}
          title={\`Block \${blocking?.name ?? ''}?\`}
          description="They won’t be able to message you or see your profile. They won’t be told."
          actionLabel="Block"
          width={340}
          onAction={() => {
            if (blocking != null) resolve([blocking.id], 'blocked');
            setBlocking(null);
          }}
        />
      </main>
    </div>
  );
}
`;export{e as default};