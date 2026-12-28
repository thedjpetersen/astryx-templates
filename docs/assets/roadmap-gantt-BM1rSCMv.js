var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Roadmap Gantt: the year's plan by team, that you change by dragging it.
 *
 * Frame: LayoutHeader (zoom, fix, add) | LayoutContent: one scroller with the
 * quarters stuck to the top and the names stuck to the left | LayoutPanel end
 * 332: the initiative you picked, its dates, progress, dates to hit and links.
 *
 * A bar's solid part is finished work. When that part has not reached today,
 * the gap is hatched, so being behind needs no label. Arrows run from what must
 * finish to what waits for it. Drag a bar so that it starts too early and its
 * arrow turns red; "Fix" moves the waiting work to the first free Monday.
 *
 * Bars move and stretch in whole weeks, with the pointer or the arrow keys
 * (Shift stretches). Every move can be undone.
 *
 * Responsive contract:
 * - >1100px: names, timeline and panel side by side. "Year" fits the space.
 * - <=1100px: the panel becomes a drawer.
 * - <=640px: the name column goes away; each name sits above its bar and stays
 *   in view while the timeline scrolls sideways.
 *
 * Container policy: rows and lines, no cards.
 *
 * Color policy: tokens, one ink per team, red only for behind and too early.
 *
 * Fixture policy: twelve fixed initiatives in 2026. "Today" is June 15.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {ChevronDownIcon, MinusIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= CALENDAR =============

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_START = MONTH_DAYS.map((_, i) => MONTH_DAYS.slice(0, i).reduce((total, days) => total + days, 0));
const YEAR = 365;
const WEEK = 7;

/** Day of 2026, counted from zero. on(5, 15) is May 15. */
function on(month: number, day: number): number {
  return MONTH_START[month - 1] + day - 1;
}
function write(day: number): string {
  const month = MONTH_START.filter(start => start <= day).length - 1;
  return \`\${MONTHS[month]} \${day - MONTH_START[month] + 1}\`;
}
/** 2026 starts on a Thursday, so day 4 is the first Monday. */
function nextMonday(day: number): number {
  return day + ((4 - (day % WEEK) + WEEK) % WEEK);
}

const TODAY = on(6, 15);

// ============= FIXTURES =============

type PersonId = 'priya' | 'marcus' | 'lena' | 'sofia' | 'jonah' | 'aisha' | 'tom' | 'omar';
type Cut = 'short' | 'bob' | 'bun' | 'curly' | 'long';

/** A small drawn portrait, so people are told apart by more than initials. */
function portrait(back: string, skin: string, hair: string, shirt: string, cut: Cut): string {
  const behind =
    cut === 'long'
      ? \`<path d="M10 18a10 10 0 0 1 20 0v13H10z" fill="\${hair}"/>\`
      : cut === 'bob'
        ? \`<path d="M10.5 18a9.5 9.5 0 0 1 19 0v6a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z" fill="\${hair}"/>\`
        : cut === 'bun'
          ? \`<circle cx="20" cy="6.5" r="4" fill="\${hair}"/>\`
          : cut === 'curly'
            ? \`<g fill="\${hair}"><circle cx="13" cy="13" r="5"/><circle cx="20" cy="10" r="6"/><circle cx="27" cy="13" r="5"/><circle cx="11.5" cy="19" r="3.5"/><circle cx="28.5" cy="19" r="3.5"/></g>\`
            : '';
  const front = cut === 'curly' ? '' : \`<path d="M12.3 18.5c-.6-6.5 3-9.7 7.7-9.7s8.3 3.2 7.7 9.7c-1.2-3-3-4.6-5-5-3.2 1.6-7.4 1-8.4 1.2-1 .8-1.7 2.2-2 3.8z" fill="\${hair}"/>\`;
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="\${back}"/>\${behind}<path d="M6 41c0-8.5 6-12 14-12s14 3.5 14 12z" fill="\${shirt}"/><path d="M16.5 23h7v6.5a3.5 3.5 0 0 1-7 0z" fill="\${skin}"/><ellipse cx="20" cy="18.5" rx="7.2" ry="8.3" fill="\${skin}"/>\${front}</svg>\`;
  return \`data:image/svg+xml,\${encodeURIComponent(svg)}\`;
}

const PEOPLE: Record<PersonId, {name: string; src: string}> = {
  priya: {name: 'Priya Raman', src: portrait('#FFD9C7', '#B97B4F', '#1F1714', '#B4402F', 'long')},
  marcus: {name: 'Marcus Bell', src: portrait('#E3E7D0', '#6F452C', '#120D0B', '#5B6B1E', 'short')},
  lena: {name: 'Lena Fischer', src: portrait('#F9D6E4', '#F6D5BE', '#D9A94A', '#B0376C', 'long')},
  sofia: {name: 'Sofia Andersson', src: portrait('#FBE7B2', '#F1C9A5', '#7A3F1D', '#A86A00', 'bun')},
  jonah: {name: 'Jonah Kim', src: portrait('#D6E4FF', '#F1C9A5', '#23222B', '#2F55D4', 'short')},
  aisha: {name: 'Aisha Karim', src: portrait('#E4DAFB', '#A86B45', '#16110F', '#6B3FC4', 'bob')},
  tom: {name: 'Tom Brennan', src: portrait('#CFE6D8', '#F2CDB0', '#B5622B', '#17603F', 'short')},
  omar: {name: 'Omar Haddad', src: portrait('#D2EEF0', '#C08A62', '#1B1512', '#0F7480', 'curly')},
};

type TeamId = 'platform' | 'growth' | 'mobile' | 'infra';

const TEAMS: {id: TeamId; name: string; ink: string; soft: string}[] = [
  {id: 'platform', name: 'Platform', ink: 'var(--rg-platform)', soft: 'var(--rg-platform-soft)'},
  {id: 'growth', name: 'Growth', ink: 'var(--rg-growth)', soft: 'var(--rg-growth-soft)'},
  {id: 'mobile', name: 'Mobile', ink: 'var(--rg-mobile)', soft: 'var(--rg-mobile-soft)'},
  {id: 'infra', name: 'Infrastructure', ink: 'var(--rg-infra)', soft: 'var(--rg-infra-soft)'},
];

interface Plan {
  id: string;
  team: TeamId;
  name: string;
  who: PersonId;
  start: number;
  end: number;
  /** 0 to 100. */
  done: number;
  about: string;
  /** Days after the start, so they move with the bar. */
  marks: {name: string; after: number}[];
  /** What has to finish first. */
  needs: string[];
}

function plan(id: string, team: TeamId, name: string, who: PersonId, start: number, end: number, done: number, about: string, marks: [string, number][], needs: string[]): Plan {
  return {id, team, name, who, start, end, done, about, needs, marks: marks.map(([label, day]) => ({name: label, after: day - start}))};
}

const PLANS: Plan[] = [
  plan('signin', 'platform', 'One sign-in', 'priya', on(1, 12), on(4, 3), 100, 'Three old login pages become one, with the same session everywhere.', [['Beta', on(3, 2)]], []),
  plan('billing', 'platform', 'Usage-based billing', 'marcus', on(4, 6), on(8, 21), 34, 'Count what each team uses and bill them for it at the end of the month.', [['Prices agreed', on(5, 15)], ['First invoice', on(7, 31)]], ['signin']),
  plan('api', 'platform', 'Public API v3', 'lena', on(8, 24), on(11, 27), 0, 'The last version that breaks anything, before large companies build on it.', [['Spec final', on(9, 18)]], ['billing']),
  plan('setup', 'growth', 'Self-serve setup', 'sofia', on(2, 2), on(5, 15), 100, 'A short checklist instead of nine screens of questions.', [['Test results', on(4, 20)]], []),
  plan('referral', 'growth', 'Referral program', 'jonah', on(5, 18), on(7, 31), 45, 'Both teams get a free month when one invites the other.', [['Open to all', on(7, 13)]], ['setup']),
  plan('pricing', 'growth', 'Team pricing', 'sofia', on(8, 10), on(10, 30), 0, 'One price per team, with usage on top.', [['Price test ends', on(9, 25)]], ['billing']),
  plan('offline', 'mobile', 'Offline reading', 'aisha', on(3, 2), on(6, 26), 91, 'Your last 50 documents open on a plane.', [['Beta', on(4, 27)]], []),
  plan('tablet', 'mobile', 'Tablet layout', 'tom', on(6, 29), on(9, 25), 0, 'Two columns, a keyboard bar and drag and drop.', [['Beta', on(8, 17)]], ['offline']),
  plan('widgets', 'mobile', 'Home screen widgets', 'aisha', on(9, 28), on(12, 4), 0, 'Today, drafts and mentions, without opening the app.', [], ['tablet']),
  plan('region', 'infra', 'Second EU region', 'omar', on(1, 5), on(5, 29), 100, 'Frankfurt can take over when Dublin is down.', [['First traffic', on(3, 23)]], []),
  plan('upgrades', 'infra', 'Upgrades without downtime', 'priya', on(6, 1), on(8, 14), 18, 'Databases update one at a time while everyone keeps working.', [], ['region']),
  plan('costs', 'infra', 'Cut cloud costs by 20%', 'omar', on(8, 17), on(12, 18), 0, 'Smaller machines at night and cheaper storage for old files.', [['Halfway check', on(10, 16)]], ['upgrades']),
];

function moved(item: Plan, by: number): Plan {
  const step = Math.max(-item.start, Math.min(YEAR - 1 - item.end, by));
  return {...item, start: item.start + step, end: item.end + step};
}
function stretched(item: Plan, by: number, edge: 'start' | 'end'): Plan {
  if (edge === 'end') return {...item, end: Math.min(YEAR - 1, Math.max(item.start + 11, item.end + by))};
  const start = Math.max(0, Math.min(item.end - 11, item.start + by));
  return {...item, start, marks: item.marks.map(mark => ({...mark, after: mark.after + item.start - start}))};
}
function isEarly(item: Plan, first: Plan): boolean {
  return item.start <= first.end;
}
function earlyLinks(items: Plan[]): [Plan, Plan][] {
  return items.flatMap(item => items.filter(first => item.needs.includes(first.id) && isEarly(item, first)).map(first => [first, item] as [Plan, Plan]));
}
/** Pushes waiting work to the first free Monday, and whatever waits on that, and so on. */
function untangled(items: Plan[]): Plan[] {
  let next = items;
  for (let pass = 0; pass < items.length; pass += 1) {
    const [link] = earlyLinks(next);
    if (!link) break;
    const [first, item] = link;
    const pushed = moved(item, nextMonday(first.end + 1) - item.start);
    if (pushed.start === item.start) break;
    next = next.map(other => (other.id === item.id ? pushed : other));
  }
  return next;
}
/** How much should be finished by today if work went at an even speed. */
function due(item: Plan): number {
  return Math.min(100, Math.max(0, ((TODAY - item.start) / (item.end - item.start + 1)) * 100));
}
function isBehind(item: Plan): boolean {
  return due(item) - item.done > 6;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1C1D22, #F0F0F2)',
  '--color-text-accent': 'light-dark(#1C1D22, #F0F0F2)',
  '--color-on-accent': 'light-dark(#FFFFFF, #17181C)',
  '--color-background-body': 'light-dark(#FFFFFF, #121316)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121316)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1D21)',
  '--color-background-popover': 'light-dark(#FFFFFF, #26282D)',
  '--color-text-primary': 'light-dark(#1C1D22, #ECECEF)',
  '--color-text-secondary': 'light-dark(#5E606A, #A4A6B0)',
  '--color-border': 'light-dark(#E5E5E9, #2B2D33)',
  '--rg-band': 'light-dark(#F8F8FA, #17181C)',
  '--rg-line': 'light-dark(#A9ABB5, #62656F)',
  '--rg-late': 'light-dark(#D13B2E, #FF8678)',
  '--rg-platform': 'light-dark(#3A5FD9, #7E9DFF)',
  '--rg-platform-soft': 'light-dark(#D3DDFB, #2A3663)',
  '--rg-growth': 'light-dark(#BE3B78, #F08BB8)',
  '--rg-growth-soft': 'light-dark(#F7D3E2, #552A3E)',
  '--rg-mobile': 'light-dark(#117F6E, #4CC9B4)',
  '--rg-mobile-soft': 'light-dark(#C5E8E1, #1D4740)',
  '--rg-infra': 'light-dark(#A66300, #EDB04C)',
  '--rg-infra-soft': 'light-dark(#F6E0BD, #513C1B)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const NAME_W = 268;
const AXIS_H = 56;
const TEAM_H = 42;
const ROW_H = 44;
const PHONE_ROW_H = 60;
const BAR_H = 24;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: {default: 12, [PHONE]: 8}, minHeight: 32},
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto'},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  zoom: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  soft: {color: 'var(--color-text-secondary)'},
  late: {color: 'var(--rg-late)'},

  // ---- scroller ----
  scroller: {position: 'relative', height: '100%', overflow: 'auto', overscrollBehavior: 'contain', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  size: (width: number, height: number) => ({width, height}),
  sheet: {position: 'relative'},
  axis: {position: 'sticky', insetBlockStart: 0, zIndex: 5, display: 'flex', height: AXIS_H, backgroundColor: 'var(--color-background-body)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)', boxSizing: 'border-box'},
  corner: {position: 'sticky', insetInlineStart: 0, zIndex: 1, width: NAME_W, flexShrink: 0, backgroundColor: 'var(--color-background-body)', borderInlineEndWidth: 1, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-border)', boxSizing: 'border-box'},
  ticks: {position: 'relative', flexGrow: 1},
  at: (left: number) => ({left}),
  quarter: {position: 'absolute', insetBlockStart: 7, paddingInlineStart: 8, fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  month: {position: 'absolute', insetBlockStart: 30, paddingInlineStart: 8, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  monthNow: {color: 'var(--color-text-primary)', fontWeight: 600},
  picture: {position: 'absolute', insetBlockStart: AXIS_H, pointerEvents: 'none', overflow: 'visible'},
  today: {position: 'absolute', insetBlockStart: 6, zIndex: 1, transform: 'translateX(-50%)', height: 20, paddingInline: 7, borderRadius: 10, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', fontSize: 12, lineHeight: '20px', fontWeight: 600},

  // ---- rows ----
  row: {position: 'relative', display: 'flex'},
  tall: (height: number) => ({height}),
  nameCell: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: NAME_W,
    flexShrink: 0,
    paddingInlineStart: 38,
    paddingInlineEnd: 14,
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-body)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  nameOn: {backgroundColor: 'var(--rg-band)', fontWeight: 600},
  nameText: {flexGrow: 1, minWidth: 0},
  share: {fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 400},
  team: {
    position: 'sticky',
    insetInlineStart: 0,
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    boxSizing: 'border-box',
    width: {default: NAME_W, [PHONE]: 'auto'},
    paddingBlockStart: 6,
    paddingInline: 12,
    borderWidth: 0,
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    backgroundColor: {default: 'var(--color-background-body)', [PHONE]: 'transparent'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  teamCount: {fontWeight: 400, color: 'var(--color-text-secondary)'},
  chevron: {display: 'flex', transitionProperty: 'transform', transitionDuration: {default: '0.15s', [REDUCED]: '0s'}},
  chevronShut: {transform: 'rotate(-90deg)'},
  track: {position: 'relative', flexGrow: 1},
  floatName: {position: 'sticky', insetInlineStart: 16, zIndex: 2, display: 'inline-block', marginBlockStart: 5, marginInlineStart: -4, paddingInline: 4, borderRadius: 5, backgroundColor: 'color-mix(in srgb, var(--color-background-body) 88%, transparent)', fontSize: 14, lineHeight: '20px', fontWeight: 550, whiteSpace: 'nowrap', pointerEvents: 'none'},

  // ---- bar ----
  bar: (left: number, width: number, top: number, color: string) => ({left, width, top, backgroundColor: color}),
  barBase: {
    position: 'absolute',
    zIndex: 1,
    height: BAR_H,
    padding: 0,
    borderWidth: 0,
    borderRadius: 7,
    color: 'inherit',
    fontFamily: 'inherit',
    cursor: 'grab',
    touchAction: 'pan-y pan-x',
    userSelect: 'none',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  barOn: {boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-text-primary)'},
  barHeld: {cursor: 'grabbing', zIndex: 4, boxShadow: '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-text-primary), var(--shadow-med)'},
  fill: (width: number, color: string) => ({width, backgroundColor: color}),
  fillBase: {position: 'absolute', insetInlineStart: 0, insetBlock: 0, borderRadius: 7, overflow: 'hidden', paddingInlineStart: 9, boxSizing: 'border-box', fontSize: 12.5, lineHeight: \`\${BAR_H}px\`, fontWeight: 650, textAlign: 'start', color: 'var(--color-background-body)', whiteSpace: 'nowrap'},
  gap: (left: number, width: number) => ({left, width}),
  gapBase: {position: 'absolute', insetBlock: 0, backgroundImage: 'repeating-linear-gradient(135deg, var(--rg-late) 0 2px, transparent 2px 7px)'},
  grip: {position: 'absolute', insetBlock: 0, width: 10, cursor: 'ew-resize'},
  gripStart: {insetInlineStart: -2},
  gripEnd: {insetInlineEnd: -2},
  mark: (left: number) => ({left}),
  markBase: {position: 'absolute', insetBlockStart: '50%', width: 11, height: 11, transform: 'translate(-50%, -50%) rotate(45deg)', borderRadius: 2.5, backgroundColor: 'var(--color-background-body)', borderWidth: 2, borderStyle: 'solid', borderColor: 'var(--color-text-primary)', boxSizing: 'border-box'},
  tip: {position: 'absolute', insetInlineStart: '50%', insetBlockEnd: 'calc(100% + 8px)', transform: 'translateX(-50%)', paddingBlock: 4, paddingInline: 9, borderRadius: 8, backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-body)', fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', pointerEvents: 'none'},
  mini: (left: number, width: number, color: string) => ({left, width, backgroundColor: color}),
  miniBase: {position: 'absolute', insetBlockStart: 20, height: 8, borderRadius: 4},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', boxSizing: 'border-box', minHeight: '100%', paddingBlockStart: 16, paddingBlockEnd: 28, paddingInline: 20, backgroundColor: 'var(--color-background-body)', borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontVariantNumeric: 'tabular-nums'},
  panelTop: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, marginInlineEnd: -8, fontSize: 14, lineHeight: '20px'},
  panelTeam: {marginInlineEnd: 'auto', fontWeight: 600},
  ink: (color: string) => ({color}),
  dot: (color: string) => ({backgroundColor: color}),
  dotBase: {width: 11, height: 11, borderRadius: 4, flexShrink: 0},
  panelName: {marginBlockStart: 8, fontSize: 21, lineHeight: '27px', letterSpacing: '-0.015em', textWrap: 'balance'},
  panelText: {margin: 0, marginBlockStart: 6, fontSize: 14.5, lineHeight: '22px', textWrap: 'pretty'},
  panelWho: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 12, fontSize: 14, lineHeight: '20px'},
  alarm: {marginBlockStart: 16, paddingBlock: 12, paddingInline: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--rg-late)', fontSize: 14, lineHeight: '20px'},
  alarmText: {margin: 0, marginBlockEnd: 10, textWrap: 'pretty'},
  sub: {marginBlockStart: 24, marginBlockEnd: 4, fontSize: 14, lineHeight: '20px'},
  line: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 38, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  lineMain: {marginInlineEnd: 'auto'},
  lineDate: {minWidth: 52, textAlign: 'center', fontWeight: 550},
  jump: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: '100%',
    minHeight: 40,
    padding: 0,
    borderWidth: 0,
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    textDecorationLine: {default: 'none', ':hover': 'underline'},
    textUnderlineOffset: 3,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <rect x="6" y="7.5" width="9" height="3.4" rx="1.7" fill="var(--rg-platform)" />
      <rect x="10" y="12.4" width="12" height="3.4" rx="1.7" fill="var(--color-on-accent)" />
      <rect x="15" y="17.3" width="7" height="3.4" rx="1.7" fill="var(--rg-infra)" />
    </svg>
  );
}

function Face({who, size}: {who: PersonId; size: 20 | 24}) {
  return <Avatar name={PEOPLE[who].name} src={PEOPLE[who].src} size={size} />;
}

/** A line through right angles, with the corners rounded off. */
function bent(points: [number, number][]): string {
  const [first, ...rest] = points;
  let d = \`M\${first[0].toFixed(1)} \${first[1].toFixed(1)}\`;
  rest.forEach(([x, y], i) => {
    const [px, py] = points[i];
    const next = rest[i + 1];
    if (!next) {
      d += \`L\${x.toFixed(1)} \${y.toFixed(1)}\`;
      return;
    }
    const r = Math.min(6, Math.hypot(x - px, y - py) / 2, Math.hypot(next[0] - x, next[1] - y) / 2);
    const inX = x - Math.sign(x - px) * r;
    const inY = y - Math.sign(y - py) * r;
    const outX = x + Math.sign(next[0] - x) * r;
    const outY = y + Math.sign(next[1] - y) * r;
    d += \`L\${inX.toFixed(1)} \${inY.toFixed(1)}Q\${x.toFixed(1)} \${y.toFixed(1)} \${outX.toFixed(1)} \${outY.toFixed(1)}\`;
  });
  return d;
}

interface Hold {
  id: string;
  mode: 'move' | 'start' | 'end';
  fromX: number;
  weeks: number;
}

function held(item: Plan, hold: Hold | null): Plan {
  if (!hold || hold.id !== item.id || hold.weeks === 0) return item;
  return hold.mode === 'move' ? moved(item, hold.weeks * WEEK) : stretched(item, hold.weeks * WEEK, hold.mode);
}

interface BarProps {
  item: Plan;
  scale: number;
  top: number;
  isPicked: boolean;
  hold: Hold | null;
  onGrab: (event: PointerEvent<HTMLButtonElement>) => void;
  onDrag: (event: PointerEvent<HTMLButtonElement>) => void;
  onDrop: () => void;
  onCancel: () => void;
  onPick: () => void;
  onKey: (event: KeyboardEvent) => void;
}

function Bar({item, scale, top, isPicked, hold, onGrab, onDrag, onDrop, onCancel, onPick, onKey}: BarProps) {
  const team = TEAMS.find(entry => entry.id === item.team) ?? TEAMS[0];
  const width = (item.end - item.start + 1) * scale;
  const filled = (width * item.done) / 100;
  const reach = Math.min(width, (TODAY - item.start) * scale);
  const isHeld = hold?.id === item.id;
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      aria-label={\`\${item.name}, \${write(item.start)} to \${write(item.end)}, \${item.done}% done\${isBehind(item) ? ', behind' : ''}\`}
      onPointerDown={onGrab}
      onPointerMove={onDrag}
      onPointerUp={onDrop}
      onPointerCancel={onCancel}
      onClick={event => event.detail === 0 && onPick()}
      onKeyDown={onKey}
      {...stylex.props(s.barBase, s.bar(item.start * scale, width, top, team.soft), isPicked && s.barOn, isHeld && s.barHeld)}>
      {item.done > 0 && <span {...stylex.props(s.fillBase, s.fill(filled, team.ink))}>{filled > 46 ? \`\${item.done}%\` : ''}</span>}
      {isBehind(item) && reach > filled && <span {...stylex.props(s.gapBase, s.gap(filled, reach - filled))} />}
      {item.marks.map(mark => (mark.after * scale > width ? null : <span key={mark.name} title={\`\${mark.name}, \${write(item.start + mark.after)}\`} {...stylex.props(s.markBase, s.mark(mark.after * scale))} />))}
      <span data-edge="start" {...stylex.props(s.grip, s.gripStart)} />
      <span data-edge="end" {...stylex.props(s.grip, s.gripEnd)} />
      {isHeld && hold.weeks !== 0 && (
        <span {...stylex.props(s.tip)}>
          {write(item.start)} to {write(item.end)}
        </span>
      )}
    </button>
  );
}

function Stepper({label, value, onStep}: {label: string; value: number; onStep: (weeks: number) => void}) {
  return (
    <div {...stylex.props(s.line)}>
      <span {...stylex.props(s.lineMain)}>{label}</span>
      <IconButton label={\`\${label} a week earlier\`} size="sm" variant="ghost" icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => onStep(-1)} />
      <span {...stylex.props(s.lineDate)}>{write(value)}</span>
      <IconButton label={\`\${label} a week later\`} size="sm" variant="ghost" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => onStep(1)} />
    </div>
  );
}

interface PanelProps {
  item: Plan;
  items: Plan[];
  onChange: (next: Plan) => void;
  onPick: (id: string) => void;
  onClose: () => void;
}

function PlanPanel({item, items, onChange, onPick, onClose}: PanelProps) {
  const team = TEAMS.find(entry => entry.id === item.team) ?? TEAMS[0];
  const first = items.filter(other => item.needs.includes(other.id));
  const after = items.filter(other => other.needs.includes(item.id));
  const blocker = first.filter(other => isEarly(item, other)).sort((a, b) => b.end - a.end)[0];
  const weeks = Math.round((item.end - item.start + 1) / WEEK);
  const jump = (other: Plan, isBad: boolean) => (
    <button key={other.id} type="button" onClick={() => onPick(other.id)} {...stylex.props(s.jump)}>
      <span {...stylex.props(s.dotBase, s.dot(TEAMS.find(entry => entry.id === other.team)?.ink ?? ''))} />
      <span {...stylex.props(s.lineMain)}>{other.name}</span>
      <span {...stylex.props(isBad ? s.late : s.soft)}>{first.includes(other) ? write(other.end) : write(other.start)}</span>
    </button>
  );
  return (
    <div {...stylex.props(s.panel)} style={PALETTE}>
      <div {...stylex.props(s.panelTop)}>
        <span {...stylex.props(s.dotBase, s.dot(team.ink))} />
        <span {...stylex.props(s.panelTeam, s.ink(team.ink))}>{team.name}</span>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      {item.id.startsWith('new') ? (
        <TextInput label="Name" isLabelHidden size="lg" containerStyle={{marginBlockStart: 8}} value={item.name} onChange={name => onChange({...item, name})} />
      ) : (
        <>
          <Heading level={2} xstyle={s.panelName}>
            {item.name}
          </Heading>
          <p {...stylex.props(s.panelText)}>{item.about}</p>
        </>
      )}
      <div {...stylex.props(s.panelWho)}>
        <Face who={item.who} size={24} />
        {PEOPLE[item.who].name}
      </div>
      {blocker && (
        <div {...stylex.props(s.alarm)}>
          <p {...stylex.props(s.alarmText)}>
            This starts {write(item.start)}, before {blocker.name} ends on {write(blocker.end)}.
          </p>
          <Button label={\`Start \${write(nextMonday(blocker.end + 1))} instead\`} size="sm" variant="secondary" onClick={() => onChange(moved(item, nextMonday(blocker.end + 1) - item.start))} />
        </div>
      )}
      <Heading level={3} xstyle={s.sub}>
        {weeks} weeks
      </Heading>
      <Stepper label="Start" value={item.start} onStep={by => onChange(moved(item, by * WEEK))} />
      <Stepper label="End" value={item.end} onStep={by => onChange(stretched(item, by * WEEK, 'end'))} />
      <Heading level={3} xstyle={s.sub}>
        {item.done}% done{isBehind(item) && <span {...stylex.props(s.late)}>, should be {Math.round(due(item))}%</span>}
      </Heading>
      <Slider label="Done" isLabelHidden min={0} max={100} value={item.done} valueDisplay="none" onChange={(done: number) => onChange({...item, done})} />
      {item.marks.length > 0 && (
        <>
          <Heading level={3} xstyle={s.sub}>
            Dates to hit
          </Heading>
          {item.marks.map(mark => (
            <div key={mark.name} {...stylex.props(s.line)}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M6 1.2 10.8 6 6 10.8 1.2 6z" fill={item.start + mark.after <= TODAY ? 'var(--color-text-primary)' : 'none'} stroke="var(--color-text-primary)" strokeWidth="1.7" strokeLinejoin="round" />
              </svg>
              <span {...stylex.props(s.lineMain)}>{mark.name}</span>
              <span {...stylex.props(s.soft)}>{write(item.start + mark.after)}</span>
            </div>
          ))}
        </>
      )}
      {first.length > 0 && (
        <>
          <Heading level={3} xstyle={s.sub}>
            Waits for
          </Heading>
          {first.map(other => jump(other, isEarly(item, other)))}
        </>
      )}
      {after.length > 0 && (
        <>
          <Heading level={3} xstyle={s.sub}>
            Holds up
          </Heading>
          {after.map(other => jump(other, isEarly(other, item)))}
        </>
      )}
    </div>
  );
}

// ============= PAGE =============

const ZOOMS = [
  {id: 'year', name: 'Year', by: 1},
  {id: 'half', name: 'Half', by: 2},
  {id: 'quarter', name: 'Quarter', by: 4},
];

export default function RoadmapGantt() {
  const toast = useToast();
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const isDocked = !useMediaQuery('(max-width: 1100px)');
  const [plans, setPlans] = useState(PLANS);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [shut, setShut] = useState<TeamId[]>([]);
  const [zoom, setZoom] = useState('year');
  const [hold, setHold] = useState<Hold | null>(null);
  const [room, setRoom] = useState(0);
  const [tallest, setTallest] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);

  // The panel starts on the work that is behind, but a phone starts on the plan.
  useEffect(() => {
    if (window.matchMedia('(min-width: 1101px)').matches) setPickedId('billing');
  }, []);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      setRoom(Math.floor(entry.contentRect.width));
      setTallest(Math.floor(entry.contentRect.height));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const names = isPhone ? 0 : NAME_W;
  const rowH = isPhone ? PHONE_ROW_H : ROW_H;
  const scale = (Math.max(640, room - names) * (ZOOMS.find(item => item.id === zoom)?.by ?? 1)) / YEAR;
  const width = Math.floor(YEAR * scale);

  // Changing the zoom keeps today where you can see it.
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node || room === 0) return;
    node.scrollLeft = TODAY * scale - (node.clientWidth - names) * 0.45;
  }, [scale, names, room]);

  const shown = plans.map(item => held(item, hold));
  const early = earlyLinks(shown);
  const picked = shown.find(item => item.id === pickedId);

  // Every row's place, shared by the bars and the arrows.
  let y = 0;
  const rows = TEAMS.map(team => {
    const isShut = shut.includes(team.id);
    const top = y;
    y += TEAM_H;
    const items = shown.filter(item => item.team === team.id);
    const placed = isShut ? [] : items.map((item, i) => ({item, top: y + i * rowH}));
    y += placed.length * rowH;
    return {team, isShut, top, items, placed};
  });
  // The grid runs to the bottom of the window, even when the rows do not.
  const height = Math.max(y + 20, tallest - AXIS_H);
  const barTop = isPhone ? 30 : (ROW_H - BAR_H) / 2;
  const middleOf = (id: string) => {
    const found = rows.flatMap(row => row.placed).find(entry => entry.item.id === id);
    return found ? found.top + barTop + BAR_H / 2 : null;
  };

  const save = (next: Plan[], words: string) => {
    const before = plans;
    setPlans(next);
    toast({body: words, endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => setPlans(before)} />, uniqueID: 'roadmap-move', collisionBehavior: 'overwrite'});
  };
  const change = (next: Plan) => setPlans(list => list.map(item => (item.id === next.id ? next : item)));

  const drop = () => {
    if (!hold) return;
    const item = plans.find(entry => entry.id === hold.id);
    if (item) {
      const next = held(item, hold);
      if (next.start !== item.start || next.end !== item.end) save(plans.map(entry => (entry.id === item.id ? next : entry)), \`\${item.name} now runs \${write(next.start)} to \${write(next.end)}\`);
      if (!dragged.current || isDocked) setPickedId(item.id);
    }
    setHold(null);
  };

  const key = (event: KeyboardEvent, item: Plan) => {
    const by = {ArrowLeft: -WEEK, ArrowRight: WEEK}[event.key];
    if (!by) return;
    event.preventDefault();
    change(event.shiftKey ? stretched(item, by, 'end') : moved(item, by));
  };

  const add = () => {
    const id = \`new\${plans.length}\`;
    const start = nextMonday(TODAY);
    setShut(list => list.filter(team => team !== 'platform'));
    setPlans(list => [...list, {id, team: 'platform', name: 'New initiative', who: 'priya', start, end: start + 6 * WEEK - 3, done: 0, about: '', marks: [], needs: []}]);
    setPickedId(id);
  };

  const panel = picked && <PlanPanel item={picked} items={shown} onChange={change} onPick={setPickedId} onClose={() => setPickedId(null)} />;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Roadmap 2026
                </Heading>
              </div>
              {early.length > 0 && <Button label={\`Fix \${early.length} early \${early.length === 1 ? 'start' : 'starts'}\`} variant="secondary" onClick={() => save(untangled(plans), 'Moved waiting work to the first free Monday')} />}
              <div {...stylex.props(s.zoom)}>
                <SegmentedControl label="Zoom" value={zoom} onChange={setZoom} layout={isPhone ? 'fill' : 'hug'}>
                  {ZOOMS.map(item => (
                    <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                  ))}
                </SegmentedControl>
              </div>
              <Button label="Add" variant="primary" isIconOnly={isPhone} icon={<Icon icon={PlusIcon} size="sm" />} onClick={add} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main" label="Roadmap 2026">
            <div ref={scroller} {...stylex.props(s.scroller)}>
              {room > 0 && (
                <div {...stylex.props(s.sheet, s.size(names + width, AXIS_H + height))}>
                  <div {...stylex.props(s.axis)}>
                    {!isPhone && <span {...stylex.props(s.corner)} />}
                    <div {...stylex.props(s.ticks)}>
                      {[0, 1, 2, 3].map(quarter => (
                        <span key={quarter} {...stylex.props(s.quarter, s.at(MONTH_START[quarter * 3] * scale))}>
                          Q{quarter + 1}
                        </span>
                      ))}
                      <span {...stylex.props(s.today, s.at(TODAY * scale))}>Today</span>
                      {MONTHS.map((month, i) => (
                        <span key={month} {...stylex.props(s.month, i === 5 && s.monthNow, s.at(MONTH_START[i] * scale))}>
                          {month}
                        </span>
                      ))}
                    </div>
                  </div>

                  <svg width={width} height={height} aria-hidden="true" {...stylex.props(s.picture)} style={{left: names}}>
                    <defs>
                      {['line', 'on', 'late'].map(kind => (
                        <marker key={kind} id={\`rg-\${kind}\`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                          <path d="M0 0.5 8 4 0 7.5Z" fill={kind === 'line' ? 'var(--rg-line)' : kind === 'on' ? 'var(--color-text-primary)' : 'var(--rg-late)'} />
                        </marker>
                      ))}
                    </defs>
                    {[0, 2].map(quarter => (
                      <rect key={quarter} x={MONTH_START[quarter * 3] * scale} y="0" width={((MONTH_START[quarter * 3 + 3] ?? YEAR) - MONTH_START[quarter * 3]) * scale} height={height} fill="var(--rg-band)" />
                    ))}
                    {MONTH_START.slice(1).map((start, i) => (
                      <path key={start} d={\`M\${Math.round(start * scale) + 0.5} 0V\${height}\`} stroke="var(--color-border)" strokeWidth="1" opacity={(i + 1) % 3 === 0 ? 1 : 0.55} />
                    ))}
                    {rows.slice(1).map(row => (
                      <path key={row.team.id} d={\`M0 \${row.top + 0.5}H\${width}\`} stroke="var(--color-border)" />
                    ))}
                    <path d={\`M\${TODAY * scale} 0V\${height}\`} stroke="var(--color-text-primary)" strokeWidth="1.5" />
                    {shown.flatMap(item =>
                      item.needs.map(id => {
                        const first = shown.find(other => other.id === id);
                        const from = middleOf(id);
                        const to = middleOf(item.id);
                        if (!first || from === null || to === null) return null;
                        const isBad = isEarly(item, first);
                        const isOn = pickedId === item.id || pickedId === id;
                        const kind = isBad ? 'late' : isOn ? 'on' : 'line';
                        const x1 = (first.end + 1) * scale;
                        const x2 = item.start * scale;
                        const way = Math.sign(to - from);
                        // With room between the bars the line drops into the row. Without it, it goes around the ends.
                        const points: [number, number][] =
                          x2 - x1 >= 18
                            ? [[x1, from], [x2 - 10, from], [x2 - 10, to], [x2 - 1, to]]
                            : [[x1, from], [x1 + 9, from], [x1 + 9, to - way * (BAR_H / 2 + 7)], [x2 - 12, to - way * (BAR_H / 2 + 7)], [x2 - 12, to], [x2 - 1, to]];
                        return <path key={\`\${id}-\${item.id}\`} d={bent(points)} fill="none" stroke={isBad ? 'var(--rg-late)' : isOn ? 'var(--color-text-primary)' : 'var(--rg-line)'} strokeWidth={isBad || isOn ? 2 : 1.5} markerEnd={\`url(#rg-\${kind})\`} />;
                      }),
                    )}
                  </svg>

                  {rows.map(({team, isShut, items, placed}) => (
                    <section key={team.id} aria-label={team.name}>
                      <div {...stylex.props(s.row, s.tall(TEAM_H))}>
                        <button type="button" aria-expanded={!isShut} onClick={() => setShut(list => (isShut ? list.filter(id => id !== team.id) : [...list, team.id]))} {...stylex.props(s.team)}>
                          <span {...stylex.props(s.chevron, isShut && s.chevronShut)}>
                            <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
                          </span>
                          <span {...stylex.props(s.ink(team.ink))}>{team.name}</span>
                          <span {...stylex.props(s.teamCount)}>{items.length}</span>
                        </button>
                        {isShut && (
                          <div {...stylex.props(s.track)}>
                            {items.map(item => (
                              <span key={item.id} title={item.name} {...stylex.props(s.miniBase, s.mini(item.start * scale - (isPhone ? 130 : 0), (item.end - item.start) * scale - 2, team.ink))} />
                            ))}
                          </div>
                        )}
                      </div>
                      {placed.map(({item}) => (
                        <div key={item.id} {...stylex.props(s.row, s.tall(rowH))}>
                          {!isPhone && (
                            <button type="button" aria-pressed={item.id === pickedId} onClick={() => setPickedId(item.id)} {...stylex.props(s.nameCell, item.id === pickedId && s.nameOn)}>
                              <span {...stylex.props(s.nameText)}>{item.name}</span>
                              <Face who={item.who} size={20} />
                            </button>
                          )}
                          <div {...stylex.props(s.track)}>
                            {isPhone && <span {...stylex.props(s.floatName)}>{item.name}</span>}
                            <Bar
                              item={item}
                              scale={scale}
                              top={barTop}
                              isPicked={item.id === pickedId}
                              hold={hold}
                              onGrab={event => {
                                if (event.button !== 0) return;
                                dragged.current = false;
                                // A finger scrolls the plan. Only a mouse or pen drags bars.
                                if (event.pointerType !== 'touch') event.currentTarget.setPointerCapture(event.pointerId);
                                const edge = (event.target as HTMLElement).dataset.edge as 'start' | 'end' | undefined;
                                setHold({id: item.id, mode: edge ?? 'move', fromX: event.clientX, weeks: 0});
                              }}
                              onDrag={event => {
                                if (!hold || hold.id !== item.id || event.pointerType === 'touch') return;
                                const weeks = Math.round((event.clientX - hold.fromX) / (WEEK * scale));
                                if (Math.abs(event.clientX - hold.fromX) > 4) dragged.current = true;
                                if (weeks !== hold.weeks) setHold({...hold, weeks});
                              }}
                              onDrop={drop}
                              onCancel={() => setHold(null)}
                              onPick={() => setPickedId(item.id)}
                              onKey={event => key(event, item)}
                            />
                          </div>
                        </div>
                      ))}
                    </section>
                  ))}
                  {!isPhone && <div {...stylex.props(s.corner, s.tall(height - y))} />}
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          isDocked && picked ? (
            <LayoutPanel width={332} padding={0} hasDivider label={picked.name}>
              {panel}
            </LayoutPanel>
          ) : undefined
        }
      />
      {!isDocked && (
        <Drawer isOpen={picked !== undefined} onOpenChange={isOpen => !isOpen && setPickedId(null)} side="end" width={isPhone ? '100%' : 380} experimental={{isFullWidthOnMobile: true}} padding={0} label={picked?.name ?? 'Initiative'}>
          {panel}
        </Drawer>
      )}
    </div>
  );
}
`;export{e as default};