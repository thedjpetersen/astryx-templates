var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Rampline, the first 90 days of a new job drawn as a hill you walk up.
 *
 * Frame: header | the hill, with a peg for every task and you on it | the three
 * stretches | the picked stretch's tasks | tabs for the plan, people and wins.
 *
 * Tasks that were not done by the end of their stretch follow you into the next
 * one. Finishing one can also count as time with someone, or suggest a win worth
 * writing down for your review.
 *
 * Responsive contract: one 430px column at every width, full height. The hill
 * scales with the column.
 *
 * Color policy: tokens, plus one burnt orange that deepens as the hill climbs.
 *
 * Fixture policy: fixed at day 34 of 90. No clock is read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  CoffeeIcon,
  MountainIcon,
  PlusIcon,
  SparklesIcon,
  TrophyIcon,
  UsersIcon,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';

const PALETTE = {
  '--stage': 'light-dark(#FFFCF8, #171310)',
  '--page': 'light-dark(#F2EAE0, #201A15)',
  '--color-accent': 'light-dark(#B0450F, #FF9E63)',
  '--color-on-accent': 'light-dark(#FFFFFF, #331204)',
  '--color-accent-muted': 'light-dark(#FBE3D2, #4A2712)',
  '--hill0': 'light-dark(#F7C58E, #7A4A1F)',
  '--hill1': 'light-dark(#EF9250, #B05A20)',
  '--hill2': 'light-dark(#D96124, #E5793A)',
  '--hill0-far': 'light-dark(#FBE5CB, #35261A)',
  '--hill1-far': 'light-dark(#FADFC9, #38251A)',
  '--hill2-far': 'light-dark(#F8D8C4, #3D2519)',
  '--peg': 'light-dark(#3B1D0C, #FFF1E4)',
} as CSSProperties;

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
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
    gap: '8px',
    minHeight: '60px',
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
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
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
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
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
    borderRadius: '18px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '240ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time. A new one replaces the last. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const count = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    count.current += 1;
    setToast({id: count.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function Toast({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.tap, shell.toastAction)}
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

// ============= TAB BAR =============

const tabStyles = stylex.create({
  bar: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    paddingInline: '8px',
    paddingBlockEnd: 'max(6px, env(safe-area-inset-bottom))',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--stage)',
  },
  tab: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    height: '58px',
    borderRadius: '14px',
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--color-accent)'},
  badge: {
    position: 'absolute',
    top: '5px',
    insetInlineStart: 'calc(50% + 6px)',
    minWidth: '18px',
    height: '18px',
    paddingInline: '5px',
    borderRadius: '9px',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: '18px',
    textAlign: 'center',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--stage)',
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
            {...stylex.props(shell.tap, tabStyles.tab, isOn && tabStyles.tabOn)}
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

// ============= PLAN =============

type PersonId = 'ines' | 'marcus' | 'yuki' | 'dele';

interface Task {
  id: string;
  title: string;
  /** Day it is due, and the stretch it now sits in: 0, 1 or 2. */
  due: number;
  leg: number;
  why: string;
  done?: boolean;
  person?: PersonId;
  win?: string;
}

const TODAY = 34;
const LEGS = [
  {name: 'Learn', days: 'Days 1 to 30', goal: 'Know the people, the product and how work ships.'},
  {name: 'Contribute', days: 'Days 31 to 60', goal: 'Ship something small that somebody needed.'},
  {name: 'Lead', days: 'Days 61 to 90', goal: 'Own one area, and say what comes next for it.'},
];

const START: Task[] = [
  {id: 't1', title: 'Set up your laptop and accounts', due: 2, leg: 0, done: true, why: 'Everything else waits on this.'},
  {id: 't2', title: 'Read the last three launch reviews', due: 6, leg: 0, done: true, why: 'The fastest way to learn what the team argues about.'},
  {id: 't3', title: 'Agree what good looks like with Ines', due: 9, leg: 0, done: true, person: 'ines', why: 'She wrote your goals. Hear them in her words.'},
  {id: 't4', title: 'Sit in on five customer calls', due: 14, leg: 0, done: true, why: 'Listen for what they do next, not what they ask for.'},
  {id: 't5', title: 'Ship a one-line fix', due: 17, leg: 0, done: true, why: 'It proves your setup works end to end.'},
  {id: 't6', title: 'Shadow an on-call week', due: 22, leg: 0, done: true, person: 'dele', why: 'You take the pager yourself in stretch three.'},
  {id: 't7', title: 'Meet your skip-level manager', due: 26, leg: 0, person: 'marcus', why: 'Marcus decides what the team works on next half.', win: 'Met Marcus and heard what matters to him this half'},
  {id: 't8', title: 'Map who owns what', due: 28, leg: 0, why: 'One page. You will send it to the next new hire.', win: 'Wrote the ownership map the team now uses'},
  {id: 't9', title: 'Pick a first project', due: 31, leg: 1, done: true, why: 'Two weeks or less, with someone waiting for it.'},
  {id: 't10', title: 'Write up the export problem', due: 36, leg: 1, done: true, why: 'Half the support tickets trace back to it.'},
  {id: 't11', title: 'Review the plan with Yuki', due: 40, leg: 1, person: 'yuki', why: 'She built the first version and knows where it breaks.'},
  {id: 't12', title: 'Ship the export fix', due: 47, leg: 1, why: 'Your first change a customer will notice.', win: 'Shipped the export fix'},
  {id: 't13', title: 'Demo it at Friday share', due: 50, leg: 1, why: 'Five minutes is plenty. Show the before.', win: 'Demoed the export fix to the whole floor'},
  {id: 't14', title: 'Ask three people how it’s going', due: 57, leg: 1, why: 'Ask now, while there is still time to change something.'},
  {id: 't15', title: 'Take your first on-call week', due: 66, leg: 2, person: 'dele', why: 'Dele is your backup all week.'},
  {id: 't16', title: 'Write the plan for exports', due: 74, leg: 2, why: 'What you would do with two quarters.', win: 'Wrote the two-quarter plan for exports'},
  {id: 't17', title: 'Mentor the next new hire', due: 80, leg: 2, why: 'Start with your ownership map.'},
  {id: 't18', title: '90-day review with Ines', due: 88, leg: 2, person: 'ines', why: 'Bring your wins. That’s what the third tab is for.'},
];

interface Person {
  id: PersonId;
  name: string;
  role: string;
  every: number;
  /** Days you have spoken, and days you missed. */
  met: number[];
  missed: number[];
}

const PEOPLE: Person[] = [
  {id: 'ines', name: 'Ines Duarte', role: 'Your manager', every: 7, met: [2, 9, 16, 23, 30], missed: []},
  {id: 'yuki', name: 'Yuki Mori', role: 'Built exports', every: 14, met: [12, 27], missed: []},
  {id: 'dele', name: 'Dele Akande', role: 'On-call lead', every: 14, met: [19], missed: [33]},
  {id: 'marcus', name: 'Marcus Reyes', role: 'Your manager’s manager', every: 28, met: [], missed: [26]},
];

const firstName = (person: Person) => person.name.split(' ')[0];

// ============= HILL =============

const W = 358;
const H = 188;
const xAt = (day: number) => 14 + (day / 90) * (W - 28);
/** A steady climb with two short level stretches, one at the end of each leg. */
function yAt(day: number): number {
  const t = day / 90;
  return 164 - t * 118 + Math.sin(t * Math.PI * 6 - 0.9) * 7;
}
function hillPath(from: number, to: number): string {
  let d = '';
  for (let day = from; day <= to; day += 1.5) d += \`\${d === '' ? 'M' : 'L'}\${xAt(day).toFixed(1)} \${yAt(day).toFixed(1)}\`;
  return \`\${d}L\${xAt(to).toFixed(1)} \${yAt(to).toFixed(1)}\`;
}
const area = (from: number, to: number) => \`\${hillPath(from, to)}V\${H}H\${xAt(from).toFixed(1)}Z\`;

const h = stylex.create({
  svg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  you: {
    transitionProperty: 'transform',
    transitionDuration: '300ms',
  },
  fade: {transitionProperty: 'opacity, fill, r', transitionDuration: '240ms'},
});

function Hill({tasks, leg}: {tasks: Task[]; leg: number}) {
  const x = xAt(TODAY);
  const y = yAt(TODAY);
  return (
    <svg
      viewBox={\`0 0 \${W} \${H}\`}
      role="img"
      aria-label={\`Day \${TODAY} of 90. \${tasks.filter(each => each.done).length} of \${tasks.length} tasks done.\`}
      {...stylex.props(h.svg)}>
      <defs>
        <clipPath id="ramp-walked">
          <rect x="0" y="0" width={x} height={H} />
        </clipPath>
        <clipPath id="ramp-body">
          <path d={\`M0 0H\${W}V\${H - 16}a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16Z\`} />
        </clipPath>
      </defs>
      <circle cx="306" cy="34" r="22" fill="var(--hill0)" opacity="0.55" />
      <g clipPath="url(#ramp-body)">
        {[0, 1, 2].map(each => (
          <g key={each} opacity={each === leg ? 1 : 0.62} {...stylex.props(h.fade)}>
            <path d={area(each * 30 - (each === 0 ? 4 : 0), (each + 1) * 30 + (each === 2 ? 4 : 0))} fill={\`var(--hill\${each}-far)\`} />
            <path
              d={area(each * 30 - (each === 0 ? 4 : 0), (each + 1) * 30 + (each === 2 ? 4 : 0))}
              fill={\`var(--hill\${each})\`}
              clipPath="url(#ramp-walked)"
            />
          </g>
        ))}
        {[30, 60].map(day => (
          <path key={day} d={\`M\${xAt(day)} \${yAt(day) + 4}V\${H}\`} stroke="var(--stage)" strokeWidth="2.5" />
        ))}
      </g>
      <path d={hillPath(-4, 94)} fill="none" stroke="var(--peg)" strokeWidth="2.5" strokeLinejoin="round" opacity="0.2" />
      <path d={hillPath(-4, 94)} fill="none" stroke="var(--peg)" strokeWidth="2.5" strokeLinejoin="round" clipPath="url(#ramp-walked)" />
      {tasks.map(task => {
        const isLate = !task.done && task.due < TODAY;
        const top = yAt(task.due) - 13;
        return (
          <g key={task.id} opacity={task.leg === leg ? 1 : 0.5} {...stylex.props(h.fade)}>
            <path d={\`M\${xAt(task.due)} \${yAt(task.due)}V\${top}\`} stroke="var(--peg)" strokeWidth="1.5" />
            <circle
              cx={xAt(task.due)}
              cy={top}
              r={task.done ? 4.5 : 4}
              fill={task.done ? 'var(--peg)' : isLate ? 'var(--color-accent)' : 'var(--stage)'}
              stroke={isLate ? 'var(--color-accent)' : 'var(--peg)'}
              strokeWidth="1.75"
            />
          </g>
        );
      })}
      <g transform={\`translate(\${x} \${y})\`}>
        <path d="M0-2V-50" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="-32" y="-72" width="64" height="26" rx="13" fill="var(--color-accent)" />
        <text y="-54.500" textAnchor="middle" fontSize="13.500" fontWeight="700" fill="var(--color-on-accent)">
          Day {TODAY}
        </text>
        <circle r="6" fill="var(--color-accent)" stroke="var(--stage)" strokeWidth="2.500" />
      </g>
    </svg>
  );
}

function Portrait({id, size}: {id: PersonId; size: number}) {
  const look = {
    ines: {bg: '#F4C9A9', skin: '#C58A62', hair: '#40221A', shirt: '#7A3B52'},
    yuki: {bg: '#D7E3D4', skin: '#EBC19D', hair: '#1D1A1E', shirt: '#3D6B57'},
    dele: {bg: '#F6DDA0', skin: '#6B422C', hair: '#15100E', shirt: '#C65A24'},
    marcus: {bg: '#CBD8E6', skin: '#B77F58', hair: '#6E6A6C', shirt: '#2F4C72'},
  }[id];
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" style={{borderRadius: '50%', display: 'block', flexShrink: 0}}>
      <rect width="44" height="44" fill={look.bg} />
      {id === 'ines' && <path d="M10 36c-1-16 0-29 12-29s13 13 12 29Z" fill={look.hair} />}
      {id === 'yuki' && <path d="M12 27C10 13 14 7 22 7s12 6 10 20Z" fill={look.hair} />}
      <path d="M7 45c1-9 7-12 15-12s14 3 15 12Z" fill={look.shirt} />
      <path d="M18 28h8v6a4 4 0 0 1-8 0Z" fill={look.skin} />
      <ellipse cx="22" cy="21" rx="8.500" ry="10" fill={look.skin} />
      {id === 'ines' && <path d="M13 22c0-9 5-11 10-12 5 2 8 5 8 12 2-10-2-14-9-14s-11 4-9 14Z" fill={look.hair} />}
      {id === 'yuki' && <path d="M13 21c0-8 4-11 9-11s9 3 9 11c-1-3-2-4-3-5H16c-1 1-2 2-3 5Z" fill={look.hair} />}
      {id === 'dele' && <path d="M13 18c-1-8 3-11 9-11s10 3 9 11c-2-4-4-5-9-5s-7 1-9 5Z" fill={look.hair} />}
      {id === 'marcus' && (
        <g fill={look.hair}>
          <path d="M13 19c-1-9 4-11 9-11s10 2 9 11c-1-5-4-6-9-6s-8 1-9 6Z" />
          <path d="M17.500 26.500c1-1.500 8-1.500 9 0-1.500-.5-7.500-.5-9 0Z" />
        </g>
      )}
      {id === 'dele' && (
        <g fill="none" stroke="#1B1213" strokeWidth="1.200">
          <circle cx="18.500" cy="21.500" r="3" />
          <circle cx="25.500" cy="21.500" r="3" />
          <path d="M21.500 21.500h1" />
        </g>
      )}
      <circle cx="18.500" cy="21.500" r="1.100" fill="#1B1213" />
      <circle cx="25.500" cy="21.500" r="1.100" fill="#1B1213" />
      <path d="M19.500 27.600c1.600 1.200 3.400 1.200 5 0" fill="none" stroke="#4A2018" strokeWidth="1.200" strokeLinecap="round" />
    </svg>
  );
}

// ============= STYLES =============

const s = stylex.create({
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  done: {fontSize: '15px', fontWeight: 650, fontVariantNumeric: 'tabular-nums', paddingInlineEnd: '10px'},
  hill: {paddingInline: '16px', flexShrink: 0},
  legs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', paddingInline: '16px', gap: '4px', marginBlockStart: '6px', flexShrink: 0},
  leg: {paddingInline: '10px', paddingBlock: '8px 9px', borderRadius: '16px', color: 'var(--color-text-secondary)'},
  legOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)'},
  legName: {display: 'block', fontSize: '16px', lineHeight: '21px', fontWeight: 650},
  legCount: {display: 'block', fontSize: '13px', lineHeight: '18px', fontVariantNumeric: 'tabular-nums'},
  goal: {paddingInline: '20px', paddingBlock: '16px 6px'},
  group: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingInline: '20px', paddingBlock: '14px 2px'},
  late: {color: 'var(--color-accent)', fontWeight: 600},
  list: {margin: 0, padding: 0, paddingInline: '8px', listStyleType: 'none'},
  row: {display: 'flex', alignItems: 'center', minHeight: '60px', borderRadius: '18px'},
  check: {display: 'grid', placeItems: 'center', width: '48px', height: '48px', borderRadius: '24px', flexShrink: 0},
  ring: {
    display: 'grid',
    placeItems: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '13px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-text-secondary)',
    color: 'var(--color-on-accent)',
    transitionProperty: 'background-color, border-color',
    transitionDuration: '160ms',
  },
  ringLate: {borderColor: 'var(--color-accent)'},
  ringOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  open: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexGrow: 1,
    minWidth: 0,
    minHeight: '52px',
    paddingInline: '4px 10px',
    borderRadius: '14px',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  },
  rowTitle: {display: 'block', fontSize: '16px', lineHeight: '21px', fontWeight: 550, textWrap: 'pretty'},
  struck: {color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', fontWeight: 450},
  chevron: {color: 'var(--color-text-secondary)', flexShrink: 0, display: 'grid'},
  end: {height: '24px'},
  why: {margin: 0, fontSize: '17px', lineHeight: '25px', textWrap: 'pretty'},
  stack: {display: 'flex', flexDirection: 'column', gap: '10px'},
  person: {paddingInline: '20px', paddingBlock: '14px 16px', borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  personTop: {display: 'flex', alignItems: 'center', gap: '12px'},
  personName: {fontSize: '17px', lineHeight: '23px', fontWeight: 600, margin: 0},
  chat: {height: '44px', borderRadius: '22px', paddingInline: '16px', fontSize: '15px', fontWeight: 600, flexShrink: 0},
  track: {display: 'block', width: '100%', height: 'auto', marginBlockStart: '12px'},
  titleBlock: {paddingInline: '20px', paddingBlock: '4px 14px'},
  suggestion: {marginInline: '16px', marginBlockEnd: '14px', padding: '16px', borderRadius: '22px', backgroundColor: 'var(--color-accent-muted)'},
  suggestionTop: {display: 'flex', gap: '10px', marginBlockEnd: '14px', fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  spark: {color: 'var(--color-accent)', flexShrink: 0, paddingBlockStart: '2px'},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'},
  win: {display: 'grid', gridTemplateColumns: '58px 1fr', alignItems: 'baseline', paddingInline: '20px', paddingBlock: '13px', borderBlockEndWidth: '1px', borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border)'},
  winDay: {fontSize: '14px', fontWeight: 650, color: 'var(--color-accent)', fontVariantNumeric: 'tabular-nums'},
  winText: {fontSize: '16px', lineHeight: '22px'},
  addWin: {display: 'flex', alignItems: 'flex-end', gap: '8px', paddingInline: '16px', paddingBlock: '16px'},
  addButton: {width: '48px', height: '48px', borderRadius: '16px', flexShrink: 0},
});

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path d="M4 24h7v-5h7v-5h8" fill="none" stroke="var(--color-on-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="8" r="2.400" fill="var(--color-on-accent)" />
    </svg>
  );
}

// ============= PAGE =============

type TabId = 'plan' | 'people' | 'wins';

interface Win {
  id: string;
  day: number;
  text: string;
}

const WINS: Win[] = [
  {id: 'w5', day: 34, text: 'Found the cause behind half the export tickets'},
  {id: 'w4', day: 22, text: 'Fixed a stale alert during on-call shadowing'},
  {id: 'w3', day: 17, text: 'First change live on day 17'},
  {id: 'w1', day: 9, text: 'Agreed goals with Ines in writing'},
];

const TAB_ICONS: Record<TabId, LucideIcon> = {plan: MountainIcon, people: UsersIcon, wins: TrophyIcon};

export default function MobileFirst90DaysPlan() {
  const [tasks, setTasks] = useState(START);
  const [people, setPeople] = useState(PEOPLE);
  const [wins, setWins] = useState(WINS);
  const [ideas, setIdeas] = useState<Win[]>([]);
  const [leg, setLeg] = useState(1);
  const [tab, setTab] = useState<TabId>('plan');
  const [openId, setOpenId] = useState<string | null>(null);
  const [lastId, setLastId] = useState('t7');
  const [text, setText] = useState('');
  const {toast, show, clear} = useToast();
  const scroller = useRef<HTMLElement | null>(null);

  useEffect(() => {
    scroller.current?.scrollTo({top: 0});
  }, [tab, leg]);

  const done = tasks.filter(each => each.done).length;
  const here = tasks.filter(each => each.leg === leg);
  const carried = leg === 1 ? tasks.filter(each => each.leg === 0 && !each.done) : [];
  const open = tasks.find(each => each.id === lastId) ?? tasks[0];

  const toggle = (task: Task) => {
    const before = {tasks, people, ideas};
    const isDone = !task.done;
    setTasks(all => all.map(each => (each.id === task.id ? {...each, done: isDone} : each)));
    if (!isDone) {
      setIdeas(all => all.filter(each => each.id !== \`win-\${task.id}\`));
      return;
    }
    const person = PEOPLE.find(each => each.id === task.person);
    if (person) {
      setPeople(all => all.map(each => (each.id === person.id ? {...each, met: [...each.met.filter(day => day !== TODAY), TODAY]} : each)));
    }
    if (task.win) setIdeas(all => [...all, {id: \`win-\${task.id}\`, day: TODAY, text: task.win!}]);
    show(task.win ? 'Done, and it looks like a win' : person ? \`Done, and logged with \${firstName(person)}\` : 'Done', () => {
      setTasks(before.tasks);
      setPeople(before.people);
      setIdeas(before.ideas);
    });
  };

  const move = (task: Task, to: number) => {
    const before = tasks;
    setTasks(all => all.map(each => (each.id === task.id ? {...each, leg: to, due: (to + 1) * 30 - 4} : each)));
    setOpenId(null);
    show(\`Moved to \${LEGS[to].name}\`, () => setTasks(before));
  };

  const chat = (person: Person) => {
    const before = people;
    setPeople(all => all.map(each => (each.id === person.id ? {...each, met: [...each.met, TODAY]} : each)));
    show(\`Logged a chat with \${firstName(person)}\`, () => setPeople(before));
  };

  const renderTask = (task: Task) => {
    const isLate = !task.done && task.due < TODAY;
    return (
      <li key={task.id} {...stylex.props(s.row)}>
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done === true}
          aria-label={task.title}
          {...stylex.props(shell.tap, s.check)}
          onClick={() => toggle(task)}>
          <span {...stylex.props(s.ring, isLate && s.ringLate, task.done === true && s.ringOn)}>
            {task.done && <Icon icon={CheckIcon} size="sm" strokeWidth={3} />}
          </span>
        </button>
        <button
          type="button"
          {...stylex.props(shell.tap, s.open)}
          onClick={() => {
            setLastId(task.id);
            setOpenId(task.id);
          }}>
          <span {...stylex.props(shell.grow)}>
            <span {...stylex.props(s.rowTitle, task.done === true && s.struck)}>{task.title}</span>
            {!task.done && (
              <span {...stylex.props(shell.note, isLate && s.late)}>
                {isLate ? \`Was due day \${task.due}\` : \`Day \${task.due}\`}
              </span>
            )}
          </span>
          <span {...stylex.props(s.chevron)}>
            <Icon icon={ChevronRightIcon} size="sm" />
          </span>
        </button>
      </li>
    );
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Mark />
            <Heading level={1} xstyle={shell.title}>
              {tab === 'plan' ? 'First 90 days' : tab === 'people' ? 'People' : 'Wins'}
            </Heading>
          </div>
          {tab === 'plan' && (
            <span {...stylex.props(s.done)}>
              {done} of {tasks.length}
            </span>
          )}
        </header>

        {tab === 'plan' && (
          <>
            <div {...stylex.props(s.hill)}>
              <Hill tasks={tasks} leg={leg} />
            </div>
            <div role="group" aria-label="Stretch" {...stylex.props(s.legs)}>
              {LEGS.map((each, i) => {
                const mine = tasks.filter(task => task.leg === i);
                return (
                  <button
                    key={each.name}
                    type="button"
                    aria-pressed={i === leg}
                    {...stylex.props(shell.tap, s.leg, i === leg && s.legOn)}
                    onClick={() => setLeg(i)}>
                    <span {...stylex.props(s.legName)}>{each.name}</span>
                    <span {...stylex.props(s.legCount)}>
                      {mine.filter(task => task.done).length} of {mine.length} done
                    </span>
                  </button>
                );
              })}
            </div>
            <main ref={scroller} {...stylex.props(shell.scroll)}>
              <p {...stylex.props(shell.note, s.goal)}>
                {LEGS[leg].days}. {LEGS[leg].goal}
              </p>
              {carried.length > 0 && (
                <>
                  <div {...stylex.props(s.group)}>
                    <Heading level={2} xstyle={shell.section}>
                      Left over from Learn
                    </Heading>
                  </div>
                  <ul {...stylex.props(s.list)}>{carried.map(renderTask)}</ul>
                  <div {...stylex.props(s.group)}>
                    <Heading level={2} xstyle={shell.section}>
                      This stretch
                    </Heading>
                  </div>
                </>
              )}
              <ul {...stylex.props(s.list)}>
                {[...here].sort((a, b) => Number(a.done ?? false) - Number(b.done ?? false) || a.due - b.due).map(renderTask)}
              </ul>
              <div {...stylex.props(s.end)} />
            </main>
          </>
        )}

        {tab === 'people' && (
          <main ref={scroller} {...stylex.props(shell.scroll)}>
            <p {...stylex.props(shell.note, s.titleBlock)}>Who to keep seeing, and whether you have.</p>
            {people.map(person => {
              const last = Math.max(0, ...person.met);
              const nextDay = last + person.every;
              const isLate = nextDay <= TODAY;
              return (
                <section key={person.id} aria-label={person.name} {...stylex.props(s.person)}>
                  <div {...stylex.props(s.personTop)}>
                    <Portrait id={person.id} size={52} />
                    <div {...stylex.props(shell.grow)}>
                      <Heading level={2} xstyle={s.personName}>
                        {person.name}
                      </Heading>
                      <p {...stylex.props(shell.note, isLate && s.late)}>
                        {last === 0
                          ? 'Not met yet'
                          : last === TODAY
                            ? 'Talked today'
                            : isLate
                              ? \`Overdue by \${TODAY - nextDay} \${TODAY - nextDay === 1 ? 'day' : 'days'}\`
                              : \`Next in \${nextDay - TODAY} \${nextDay - TODAY === 1 ? 'day' : 'days'}\`}
                      </p>
                    </div>
                    {last !== TODAY && (
                      <Button
                        label={\`Log a chat with \${firstName(person)}\`}
                        variant="secondary"
                        icon={<Icon icon={CoffeeIcon} size="sm" />}
                        xstyle={s.chat}
                        onClick={() => chat(person)}>
                        Talked
                      </Button>
                    )}
                  </div>
                  <svg viewBox="-2 0 356 24" aria-hidden="true" {...stylex.props(s.track)}>
                    <path d="M4 12H346" stroke="var(--color-border-emphasized)" strokeWidth="2" strokeLinecap="round" />
                    <path d={\`M4 12H\${4 + (TODAY / 90) * 342}\`} stroke="var(--hill1)" strokeWidth="2" strokeLinecap="round" />
                    {Array.from({length: 12}, (_, i) => nextDay + i * person.every)
                      .filter(day => day > TODAY && day <= 90)
                      .map(day => (
                        <circle key={day} cx={4 + (day / 90) * 342} cy="12" r="4.500" fill="var(--stage)" stroke="var(--color-border-emphasized)" strokeWidth="2" />
                      ))}
                    {person.missed.map(day => (
                      <g key={day} transform={\`translate(\${4 + (day / 90) * 342} 12)\`}>
                        <circle r="8" fill="var(--stage)" />
                        <path d="M-4-4 4 4M4-4-4 4" stroke="var(--color-accent)" strokeWidth="2.500" strokeLinecap="round" />
                      </g>
                    ))}
                    {person.met.map(day => (
                      <circle key={day} cx={4 + (day / 90) * 342} cy="12" r="6" fill="var(--color-accent)" stroke="var(--stage)" strokeWidth="2" />
                    ))}
                  </svg>
                  <span {...stylex.props(shell.note)}>
                    {person.role}, every {person.every === 7 ? 'week' : \`\${person.every / 7} weeks\`}
                  </span>
                </section>
              );
            })}
          </main>
        )}

        {tab === 'wins' && (
          <main ref={scroller} {...stylex.props(shell.scroll)}>
            <p {...stylex.props(shell.note, s.titleBlock)}>{wins.length} to bring to your 90-day review with Ines.</p>
            {ideas.map(idea => (
              <section key={idea.id} aria-label="Suggested win" {...stylex.props(s.suggestion)}>
                <div {...stylex.props(s.suggestionTop)}>
                  <span {...stylex.props(s.spark)}>
                    <Icon icon={SparklesIcon} size="md" />
                  </span>
                  {idea.text}
                </div>
                <div {...stylex.props(s.pair)}>
                  <Button
                    label="Not a win"
                    variant="secondary"
                    width="100%"
                    xstyle={shell.cta}
                    onClick={() => setIdeas(all => all.filter(each => each.id !== idea.id))}
                  />
                  <Button
                    label="Keep it"
                    variant="primary"
                    width="100%"
                    xstyle={shell.cta}
                    onClick={() => {
                      setWins(all => [idea, ...all]);
                      setIdeas(all => all.filter(each => each.id !== idea.id));
                    }}
                  />
                </div>
              </section>
            ))}
            {wins.map(win => (
              <div key={win.id} {...stylex.props(s.win)}>
                <span {...stylex.props(s.winDay)}>Day {win.day}</span>
                <span {...stylex.props(s.winText)}>{win.text}</span>
              </div>
            ))}
            <form
              {...stylex.props(s.addWin)}
              onSubmit={event => {
                event.preventDefault();
                if (text.trim() === '') return;
                setWins(all => [{id: \`own-\${all.length}\`, day: TODAY, text: text.trim()}, ...all]);
                setText('');
              }}>
              <div {...stylex.props(shell.grow)}>
                <TextInput
                  label="Add a win"
                  placeholder="What went well?"
                  size="lg"
                  value={text}
                  onChange={(value: string) => setText(value)}
                  controlStyle={{height: 48, borderRadius: 16}}
                />
              </div>
              <Button
                type="submit"
                label="Add win"
                variant="primary"
                isIconOnly
                isDisabled={text.trim() === ''}
                icon={<Icon icon={PlusIcon} size="md" />}
                xstyle={s.addButton}
              />
            </form>
          </main>
        )}

        <TabBar
          tabs={[
            {id: 'plan', label: 'Plan', icon: TAB_ICONS.plan},
            {id: 'people', label: 'People', icon: TAB_ICONS.people},
            {id: 'wins', label: 'Wins', icon: TAB_ICONS.wins, badge: ideas.length},
          ]}
          value={tab}
          onChange={next => {
            clear();
            setTab(next);
          }}
        />
        <Toast toast={toast} bottom={78} onClear={clear} />
      </div>

      <BottomSheet
        isOpen={openId != null}
        onOpenChange={next => !next && setOpenId(null)}
        label={open.title}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div {...stylex.props(s.stack)}>
            <div>
              <p {...stylex.props(shell.note)}>
                {LEGS[open.leg].name}, day {open.due}
              </p>
              <Heading level={2} xstyle={shell.title}>
                {open.title}
              </Heading>
            </div>
            <p {...stylex.props(s.why)}>{open.why}</p>
          </div>
          {open.person && (
            <div {...stylex.props(s.personTop)}>
              <Portrait id={open.person} size={44} />
              <p {...stylex.props(shell.body)}>
                Finishing this logs a chat with {firstName(PEOPLE.find(each => each.id === open.person)!)}.
              </p>
            </div>
          )}
          <div {...stylex.props(!open.done && open.leg < 2 && s.pair)}>
            {!open.done && open.leg < 2 && (
              <Button
                label={\`Move to \${LEGS[open.leg + 1].name}\`}
                variant="secondary"
                width="100%"
                icon={<Icon icon={ArrowRightIcon} size="sm" />}
                xstyle={shell.cta}
                onClick={() => move(open, open.leg + 1)}>
                {LEGS[open.leg + 1].name}
              </Button>
            )}
            <Button
              label={open.done ? 'Mark as not done' : 'Mark done'}
              variant={open.done ? 'secondary' : 'primary'}
              width="100%"
              xstyle={shell.cta}
              onClick={() => {
                toggle(open);
                setOpenId(null);
              }}
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};