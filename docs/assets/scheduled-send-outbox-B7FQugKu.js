var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Scheduled & Snoozed Mail — an outbox ordered by when mail moves ("Later").
 *
 * Frame: title bar (LayoutHeader) | one centered column (max 940px): a send in
 * its undo window, a seven-day strip, then an agenda grouped by day.
 *
 * Responsive contract:
 * - >=760px: each strip day shows a 6 AM to midnight track with one mark per
 *   message; agenda rows are time | person | message | actions.
 * - <760px: strip days shrink to weekday, date and dots; the time sits above
 *   the message; secondary row actions move into a menu.
 * - Only the column scrolls. Nothing pans horizontally at any width.
 *
 * Container policy: agenda rows on one surface with hairlines. The undo window
 * is the only raised element, because it is the only thing with a deadline.
 *
 * Fixture policy: time is minutes from midnight on Thu, Jul 2 2026, and "now"
 * is pinned at 1:15 PM. Only the 30-second undo window counts down.
 */

import {useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Calendar, type ISODateString} from '@astryxdesign/core/Calendar';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Popover} from '@astryxdesign/core/Popover';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {useToast} from '@astryxdesign/core/Toast';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {
  AlarmClockIcon,
  CalendarClockIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  InboxIcon,
  SendHorizontalIcon,
  Trash2Icon,
  UndoIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

const DAY = 24 * 60;
const at = (day: number, hour: number, minute = 0) => day * DAY + hour * 60 + minute;
/** Thu, Jul 2 2026, 1:15 PM in San Francisco. */
const NOW = at(0, 13, 15);

type Tone = 'blue' | 'teal' | 'orange' | 'pink' | 'green' | 'purple' | 'cyan' | 'yellow';
interface Place {
  city: string;
  /** Hours ahead of San Francisco. */
  ahead: number;
}
const SF: Place = {city: 'San Francisco', ahead: 0};
const NEW_YORK: Place = {city: 'New York', ahead: 3};
const LONDON: Place = {city: 'London', ahead: 8};
const BERLIN: Place = {city: 'Berlin', ahead: 9};
const SINGAPORE: Place = {city: 'Singapore', ahead: 15};

interface Item {
  id: string;
  kind: 'send' | 'snooze';
  name: string;
  tone: Tone;
  /** Set for lists: how many people receive it. */
  people?: number;
  place: Place;
  subject: string;
  body: string[];
  /** Minutes from midnight today. Null means the message is a draft. */
  when: number | null;
}

const ITEMS: Item[] = [
  {id: 's1', kind: 'send', name: 'Northwind board', tone: 'blue', people: 5, place: NEW_YORK, subject: 'Q2 numbers before Thursday’s call', body: ['Hello all,', 'The Q2 deck and a one-page summary are attached. Net retention held at 116%, and the churn we saw in May has fully reversed.', 'I will leave 20 minutes for questions.', 'Mara'], when: at(0, 16, 30)},
  {id: 's2', kind: 'send', name: 'Priya Raman', tone: 'teal', place: SF, subject: 'Re: Onsite agenda', body: ['I moved the roadmap session to after lunch so the platform team can join.', 'The invite is updated. Could you book the larger room?'], when: at(0, 17)},
  {id: 's3', kind: 'send', name: 'Jonas Feld', tone: 'orange', place: BERLIN, subject: 'Interview panel for the platform roles', body: ['Hi Jonas,', 'You have the systems conversation for both candidates next Wednesday. Their work samples are in the shared folder.', 'Tell me if you would rather swap with Ines.', 'Mara'], when: at(0, 18, 45)},
  {id: 's4', kind: 'send', name: 'Everyone at Lumen Labs', tone: 'purple', people: 214, place: SF, subject: 'July priorities', body: ['Three things this month: ship the usage explorer, close the Northwind renewal, and hire for both platform roles.', 'If your work does not support one of them, talk to your lead this week.'], when: at(1, 8)},
  {id: 's5', kind: 'send', name: 'Mei Tan', tone: 'pink', place: SINGAPORE, subject: 'Pilot agreement, final copy', body: ['Hi Mei,', 'Here is the final copy with the support hours we agreed. It needs one signature on page 4.', 'Mara'], when: at(1, 17)},
  {id: 's6', kind: 'send', name: 'Dana Whitfield', tone: 'green', place: NEW_YORK, subject: 'Renewal paperwork', body: ['Hi Dana,', 'The countersigned order form and the updated data agreement are attached. Our legal team is ready when you are.'], when: at(4, 9)},
  {id: 's7', kind: 'send', name: 'Owen Clarke', tone: 'cyan', place: LONDON, subject: 'Press questions for launch day', body: ['Owen, these are the six questions we expect, with short answers.', 'Please mark anything you would not want quoted.'], when: at(6, 7, 30)},
  {id: 'd1', kind: 'send', name: 'Halden Studio', tone: 'yellow', place: LONDON, subject: 'Quote for 20 more seats', body: ['Hi team,', 'Twenty more seats would bring you to 60. I have kept the price per seat the same.'], when: null},
  {id: 'z1', kind: 'snooze', name: 'Brightline Accounts', tone: 'orange', place: SF, subject: 'Invoice 2214 looks unpaid', body: ['Our records show invoice 2214 as unpaid since June 18. Can you confirm it is in your next payment run?'], when: at(1, 8)},
  {id: 'z2', kind: 'snooze', name: 'Ines Moreau', tone: 'pink', place: SF, subject: 'Start date and equipment', body: ['Thank you again for the offer. Would August 3 work as a start date? I also have a question about the laptop options.'], when: at(1, 13)},
  {id: 'z3', kind: 'snooze', name: 'Sam Okafor', tone: 'green', place: SF, subject: 'On-call swap for the 11th', body: ['Could you take Saturday the 11th? I can cover your Sunday in return.'], when: at(4, 9)},
  {id: 'z4', kind: 'snooze', name: 'Travel desk', tone: 'blue', place: SF, subject: 'Berlin trip: pick a flight by Wednesday', body: ['We are holding two flights for you until Wednesday evening. Both arrive the day before the offsite.'], when: at(6, 8, 30)},
];

const LEAVING: Item = {id: 'u1', kind: 'send', name: 'Sam Okafor', tone: 'green', place: SF, subject: 'Standup notes', body: ['The import fix is out. We moved the demo to Friday.'], when: NOW};
const UNDO_SECONDS = 30;

// ============= TIME =============

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateOf = (day: number) => new Date(Date.UTC(2026, 6, 2 + day));
const isoOf = (day: number) => dateOf(day).toISOString().slice(0, 10) as ISODateString;
const dayOfIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 6, 2)) / 86_400_000);
};
const dayOf = (when: number) => Math.floor(when / DAY);
const weekday = (day: number) => WEEKDAYS[dateOf(day).getUTCDay()];
const monthDay = (day: number) => \`\${MONTHS[dateOf(day).getUTCMonth()]} \${dateOf(day).getUTCDate()}\`;
const isWeekend = (day: number) => [0, 6].includes(dateOf(day).getUTCDay());

function clock(when: number): string {
  const minutes = ((when % DAY) + DAY) % DAY;
  const h = Math.floor(minutes / 60);
  return \`\${h % 12 || 12}:\${String(minutes % 60).padStart(2, '0')} \${h < 12 ? 'AM' : 'PM'}\`;
}
const dayName = (day: number) => (day === 0 ? 'Today' : day === 1 ? 'Tomorrow' : weekday(day));
/** "today at 4:30 PM", "tomorrow at 8:00 AM", "Mon, Jul 6 at 9:00 AM" */
function full(when: number): string {
  const day = dayOf(when);
  const name = day === 0 ? 'today' : day === 1 ? 'tomorrow' : \`\${weekday(day).slice(0, 3)}, \${monthDay(day)}\`;
  return \`\${name} at \${clock(when)}\`;
}
function countdown(when: number): string {
  const left = when - NOW;
  if (left <= 0) return 'now';
  if (left < 60) return \`in \${left}m\`;
  if (left < DAY) return \`in \${Math.floor(left / 60)}h \${left % 60 ? \`\${left % 60}m\` : ''}\`.trim();
  const days = dayOf(when);
  return \`in \${days} \${days === 1 ? 'day' : 'days'}\`;
}

type Arrival = {local: number; label: string; problem: 'night' | 'weekend' | null; better: number | null};
/** What the send time feels like for the person who receives it. */
function arrival(item: Item): Arrival | null {
  if (item.kind !== 'send' || item.when === null || item.place.ahead === 0) return null;
  const local = item.when + item.place.ahead * 60;
  const hour = Math.floor((((local % DAY) + DAY) % DAY) / 60);
  const day = dayOf(local);
  const problem = isWeekend(day) ? 'weekend' : hour < 7 || hour >= 21 ? 'night' : null;
  const shifted = day !== dayOf(item.when) ? \` \${weekday(day)}\` : '';
  let better: number | null = null;
  if (problem) {
    let target = hour < 9 && problem === 'night' ? day : day + 1;
    while (isWeekend(target)) target += 1;
    better = at(target, 9) - item.place.ahead * 60;
  }
  return {local, label: \`\${clock(local)}\${shifted} in \${item.place.city}\`, problem, better};
}

// ============= STYLES =============

const PHONE = '@media (max-width: 759px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

/**
 * Later's plum, scoped to this page. Both schemes live here as custom
 * properties because the StyleX build step does not keep light-dark() in rules.
 */
const theme = {
  '--color-accent': 'light-dark(#8A2A66, #F0A3CF)',
  '--color-text-accent': 'light-dark(#8A2A66, #F0A3CF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #380C28)',
  '--color-accent-muted': 'light-dark(rgba(138, 42, 102, 0.09), rgba(240, 163, 207, 0.14))',
  '--later-page': 'light-dark(#F7F4F7, #141215)',
  '--later-sheet': 'light-dark(#FFFFFF, #1F1C20)',
  '--later-amber': 'light-dark(#8F5200, #F5C15C)',
  '--later-amber-soft': 'light-dark(#FFF1D6, #372A14)',
  '--later-pin-amber': 'light-dark(#D98200, #F5B642)',
  '--later-dawn': 'light-dark(#F6D9C4, #4A3238)',
  '--later-noon': 'light-dark(#FFF6E0, #38333C)',
  '--later-dusk': 'light-dark(#DCC4E4, #30253F)',
} as CSSProperties;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  secondary: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},

  // ---- frame ----
  bar: {display: 'flex', alignItems: 'center', gap: {default: 16, [PHONE]: 10}, height: 60, boxSizing: 'border-box', paddingInline: {default: 24, [PHONE]: 14}, backgroundColor: 'var(--later-sheet)'},
  mark: {width: 26, height: 26, flexShrink: 0},
  brand: {display: 'flex', alignItems: 'center', gap: 10},
  now: {marginInlineStart: 'auto', whiteSpace: 'nowrap'},
  scroll: {height: '100%', overflowY: 'auto', backgroundColor: 'var(--later-page)'},
  column: {maxWidth: 940, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 12}, paddingTop: {default: 24, [PHONE]: 14}, paddingBottom: 72},

  // ---- undo window ----
  leaving: {display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16, paddingBlock: 10, paddingInlineStart: 14, paddingInlineEnd: 10, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--later-sheet)', boxShadow: '0 0 0 1.5px var(--color-accent), 0 6px 20px var(--color-shadow)', animationName: {default: rise, [CALM]: 'none'}, animationDuration: '200ms'},
  ring: {position: 'relative', display: 'grid', placeItems: 'center', width: 38, height: 38, flexShrink: 0, color: 'var(--color-accent)', fontSize: '0.8125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  ringSvg: {position: 'absolute', inset: 0, transform: 'rotate(-90deg)'},
  ringArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: {default: '1000ms', [CALM]: '0ms'}, transitionTimingFunction: 'linear'},

  // ---- week strip ----
  strip: {display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: {default: 6, [PHONE]: 2}, marginBottom: 8},
  day: {display: 'flex', flexDirection: 'column', gap: {default: 8, [PHONE]: 4}, alignItems: {default: 'stretch', [PHONE]: 'center'}, minWidth: 0, paddingTop: 10, paddingBottom: {default: 10, [PHONE]: 8}, paddingInline: {default: 10, [PHONE]: 0}, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  dayOn: {backgroundColor: {default: 'var(--later-sheet)', ':hover': 'var(--later-sheet)'}, boxShadow: '0 0 0 1.5px var(--color-accent)'},
  dayHead: {display: 'flex', flexDirection: {default: 'row', [PHONE]: 'column'}, alignItems: {default: 'baseline', [PHONE]: 'center'}, gap: {default: 6, [PHONE]: 2}, fontSize: '0.8125rem', fontWeight: 600},
  dayDate: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  dayDatePhone: {fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  dayToday: {color: 'var(--color-accent)'},
  track: {position: 'relative', height: 30, borderRadius: 6, overflow: 'hidden', backgroundImage: 'linear-gradient(90deg, var(--later-dawn), var(--later-noon) 32%, var(--later-noon) 55%, var(--later-dusk))'},
  trackWeekend: {opacity: 0.6},
  past: (percent: number) => ({position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: \`\${percent}%\`, backgroundColor: 'var(--later-page)', opacity: 0.72, borderInlineEndWidth: 1.5, borderInlineEndStyle: 'solid', borderInlineEndColor: 'var(--color-text-primary)'}),
  pin: (percent: number) => ({position: 'absolute', insetBlock: 5, insetInlineStart: \`\${percent}%\`, width: 3, marginInlineStart: -1.5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)', boxShadow: '0 0 0 1px var(--later-noon)'}),
  pinWarn: {backgroundColor: 'var(--later-pin-amber)'},
  dots: {display: 'flex', gap: 3, height: 5},
  dot: {width: 5, height: 5, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)'},
  dotWarn: {backgroundColor: 'var(--later-pin-amber)'},

  // ---- agenda ----
  groupHead: {display: 'flex', alignItems: 'baseline', gap: 8, paddingTop: 20, paddingBottom: 8, paddingInline: 4, fontWeight: 600},
  sheet: {borderRadius: 'var(--radius-container)', backgroundColor: 'var(--later-sheet)', boxShadow: '0 0 0 1px var(--color-border), 0 1px 2px var(--color-shadow)', overflow: 'clip'},
  row: {borderTopWidth: {default: 1, ':first-child': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowGrid: {display: 'flex', alignItems: 'flex-start', paddingInlineStart: {default: 20, [PHONE]: 14}, paddingInlineEnd: {default: 14, [PHONE]: 6}, paddingBlock: 14, gap: {default: 0, [PHONE]: 4}},
  time: {width: 92, flexShrink: 0},
  timeMain: {fontSize: '0.9375rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  phoneTime: {display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 6},
  open: {display: 'flex', alignItems: 'flex-start', gap: 12, flexGrow: 1, minWidth: 0, borderRadius: 'var(--radius-inner)', outlineOffset: 2},
  who: {display: 'flex', alignItems: 'center', gap: 8, minWidth: 0},
  people: {display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0},
  line: {marginTop: 1},
  arrival: {display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 24, fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  arrivalLine: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2, marginTop: 6, marginInlineStart: {default: 136, [PHONE]: 44}},
  arrivalBox: {display: 'flex', alignItems: 'flex-start', flexDirection: 'column', flexGrow: 1, minWidth: 0},
  arrivalWarn: {color: 'var(--later-amber)', fontWeight: 500},
  better: {display: 'inline-flex', alignItems: 'center', minHeight: 24, paddingInline: 10, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'var(--later-amber-soft)', ':hover': 'var(--color-overlay-pressed)'}, color: 'var(--later-amber)', fontSize: '0.8125rem', fontWeight: 600, outlineOffset: 2},
  actions: {display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, marginTop: 2},
  preview: {display: 'flex', flexDirection: 'column', gap: 10, marginInlineStart: {default: 156, [PHONE]: 58}, marginInlineEnd: 20, paddingBottom: 18, maxWidth: 580, fontSize: '0.9375rem', lineHeight: '23px'},
  para: {margin: 0, textWrap: 'pretty'},

  // ---- picker ----
  picker: {display: 'flex', flexDirection: 'column', gap: 2, padding: 6},
  pickerHead: {paddingInline: 10, paddingTop: 8, paddingBottom: 6, fontWeight: 600},
  preset: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 46, paddingInline: 10, paddingBlock: 5, boxSizing: 'border-box', borderRadius: 'var(--radius-inner)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  presetWhen: {textAlign: 'end', whiteSpace: 'nowrap', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums'},
  rule: {height: 1, marginBlock: 4, marginInline: 10, backgroundColor: 'var(--color-border)'},
  custom: {display: 'flex', flexDirection: 'column', gap: 12, padding: 14},
  customHead: {display: 'flex', alignItems: 'center', gap: 6, marginInlineStart: -6, fontWeight: 600},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function LaterMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <circle cx="13" cy="13" r="12" style={{fill: 'var(--color-accent)'}} />
      <path d="M5.5 15.5a7.5 7.5 0 0 1 15 0z" style={{fill: 'var(--color-on-accent)'}} />
      <path d="M4 18.5h18" strokeWidth="1.8" strokeLinecap="round" style={{stroke: 'var(--color-on-accent)'}} opacity="0.65" />
    </svg>
  );
}

/** The reader's sky: the sun part-way along its arc by day, a moon by night. */
function SkyDial({local}: {local: number}) {
  const hour = (((local % DAY) + DAY) % DAY) / 60;
  const isDay = hour >= 6 && hour < 20;
  const angle = ((hour - 6) / 14) * Math.PI;
  return (
    <svg viewBox="0 0 26 18" width="26" height="18" aria-hidden="true" style={{flexShrink: 0}}>
      {isDay ? (
        <>
          <path d="M4 14.5a9 10 0 0 1 18 0" fill="none" stroke="currentColor" strokeWidth="1.25" opacity="0.4" />
          <circle cx={13 - Math.cos(angle) * 9} cy={14.5 - Math.sin(angle) * 10} r="3.1" fill="currentColor" />
        </>
      ) : (
        <path d="M17.6 10.9A6 6 0 1 1 11.2 2.7a4.8 4.8 0 0 0 6.4 8.2z" fill="currentColor" />
      )}
      <path d="M1.5 16.5h23" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" opacity="0.4" />
    </svg>
  );
}

function UndoRing({left}: {left: number}) {
  const length = 2 * Math.PI * 17;
  return (
    <span role="timer" aria-label={\`\${left} seconds left\`} {...stylex.props(s.ring)}>
      <svg viewBox="0 0 38 38" aria-hidden="true" {...stylex.props(s.ringSvg)}>
        <circle cx="19" cy="19" r="17" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.18" />
        <circle cx="19" cy="19" r="17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - left / UNDO_SECONDS)} {...stylex.props(s.ringArc)} />
      </svg>
      {left}
    </span>
  );
}

const TRACK_START = 6 * 60;
const trackPercent = (when: number) => {
  const minutes = ((when % DAY) + DAY) % DAY;
  return Math.max(2, Math.min(98, ((minutes - TRACK_START) / (DAY - TRACK_START)) * 100));
};

function WeekStrip({items, day, onDay, isPhone}: {items: Item[]; day: number | null; onDay: (day: number | null) => void; isPhone: boolean}) {
  return (
    <div role="group" aria-label="Next seven days" {...stylex.props(s.strip)}>
      {[0, 1, 2, 3, 4, 5, 6].map(d => {
        const here = items.filter(i => i.when !== null && dayOf(i.when) === d);
        const date = dateOf(d).getUTCDate();
        return (
          <Tap
            key={d}
            xstyle={[s.day, day === d && s.dayOn]}
            aria-pressed={day === d}
            aria-label={\`\${weekday(d)}, \${monthDay(d)}: \${here.length} \${here.length === 1 ? 'message' : 'messages'}\`}
            onClick={() => onDay(day === d ? null : d)}>
            <span {...stylex.props(s.dayHead, d === 0 && s.dayToday)}>
              {weekday(d).slice(0, 3)}
              <span {...stylex.props(isPhone ? s.dayDatePhone : s.dayDate)}>{date}</span>
            </span>
            {isPhone ? (
              <span {...stylex.props(s.dots)}>
                {here.slice(0, 3).map(i => <span key={i.id} {...stylex.props(s.dot, arrival(i)?.problem != null && s.dotWarn)} />)}
              </span>
            ) : (
              <span {...stylex.props(s.track, isWeekend(d) && here.length === 0 && s.trackWeekend)}>
                {d === 0 && <span {...stylex.props(s.past(trackPercent(NOW)))} />}
                {here.map(i => <span key={i.id} title={\`\${clock(i.when!)}, \${i.name}\`} {...stylex.props(s.pin(trackPercent(i.when!)), arrival(i)?.problem != null && s.pinWarn)} />)}
              </span>
            )}
          </Tap>
        );
      })}
    </div>
  );
}

function WhenPicker({item, onPick}: {item: Item; onPick: (when: number) => void}) {
  const start = item.when ?? at(1, 9);
  const [isCustom, setIsCustom] = useState(false);
  const [date, setDate] = useState(isoOf(Math.max(0, dayOf(start))));
  const [time, setTime] = useState<ISOTimeString | undefined>(() => {
    const minutes = start % DAY;
    return \`\${String(Math.floor(minutes / 60)).padStart(2, '0')}:\${String(minutes % 60).padStart(2, '0')}\` as ISOTimeString;
  });
  const {ahead, city} = item.place;
  const isAway = item.kind === 'send' && ahead !== 0;
  const theirTime = (when: number) => \`\${clock(when + ahead * 60)}\${dayOf(when + ahead * 60) !== dayOf(when) ? \` \${weekday(dayOf(when + ahead * 60)).slice(0, 3)}\` : ''} in \${city}\`;

  const presets: {title: string; when: number}[] = [];
  if (isAway) {
    let target = dayOf(NOW + ahead * 60) + 1;
    while (isWeekend(target) || at(target, 9) - ahead * 60 <= NOW) target += 1;
    presets.push({title: 'When their day starts', when: at(target, 9) - ahead * 60});
  } else {
    presets.push({title: 'This afternoon', when: at(0, 15)});
  }
  presets.push({title: 'Tomorrow morning', when: at(1, 8)}, {title: 'Monday morning', when: at(4, 8)});

  const chosen = time ? at(dayOfIso(date), Number(time.slice(0, 2)), Number(time.slice(3, 5))) : null;
  const isPast = chosen !== null && chosen <= NOW;

  if (!isCustom) {
    return (
      <div {...stylex.props(s.picker)}>
        <div {...stylex.props(s.pickerHead)}>{item.kind === 'snooze' ? 'Bring it back' : item.when === null ? 'Send later' : 'Move this send'}</div>
        {presets.map(p => (
          <Tap key={p.title} xstyle={s.preset} onClick={() => onPick(p.when)}>
            <span {...stylex.props(s.grow)}>{p.title}</span>
            <span {...stylex.props(s.presetWhen)}>
              <div>{dayOf(p.when) === 0 ? 'Today' : weekday(dayOf(p.when)).slice(0, 3)}, {clock(p.when)}</div>
              {isAway && <div {...stylex.props(s.small)}>{theirTime(p.when)}</div>}
            </span>
          </Tap>
        ))}
        <div {...stylex.props(s.rule)} />
        <Tap xstyle={s.preset} onClick={() => setIsCustom(true)}>
          <span {...stylex.props(s.grow)}>Pick a date and time</span>
          <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
        </Tap>
      </div>
    );
  }
  return (
    <div {...stylex.props(s.custom)}>
      <div {...stylex.props(s.customHead)}>
        <IconButton label="Back to suggestions" icon={<Icon icon={ChevronLeftIcon} size="sm" />} variant="ghost" size="sm" onClick={() => setIsCustom(false)} />
        Pick a date and time
      </div>
      <Calendar value={date} focusDate={date} min={isoOf(0)} onChange={setDate} />
      <TimeInput label="Time" value={time} onChange={setTime} increment={15} status={isPast ? {type: 'error', message: 'That time has passed'} : undefined} />
      {isAway && chosen !== null && !isPast && (
        <span {...stylex.props(s.arrival)}><SkyDial local={chosen + ahead * 60} />{theirTime(chosen)}</span>
      )}
      <Button label={chosen === null || isPast ? 'Choose a time' : \`\${item.kind === 'snooze' ? 'Return' : 'Send'} \${full(chosen)}\`} variant="primary" isDisabled={chosen === null || isPast} onClick={() => chosen !== null && onPick(chosen)} />
    </div>
  );
}

function AgendaRow({
  item,
  isPhone,
  isOpen,
  onToggle,
  onMove,
  onNow,
  onCancel,
}: {
  item: Item;
  isPhone: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onMove: (when: number) => void;
  onNow: () => void;
  onCancel: () => void;
}) {
  const [isPicking, setIsPicking] = useState(false);
  const isSnooze = item.kind === 'snooze';
  const isDraft = !isSnooze && item.when === null;
  const there = arrival(item);
  const labels = isSnooze
    ? {now: 'Move to inbox now', move: 'Change return time', cancel: 'Archive'}
    : {now: 'Send now', move: isDraft ? 'Schedule' : 'Change send time', cancel: isDraft ? 'Delete draft' : 'Cancel send'};
  const nowIcon = isSnooze ? InboxIcon : SendHorizontalIcon;
  const cancelIcon = isDraft ? Trash2Icon : XIcon;

  return (
    <li {...stylex.props(s.row)}>
      <div {...stylex.props(s.rowGrid)}>
        <div {...stylex.props(s.arrivalBox)}>
          <div style={{display: 'flex', width: '100%'}}>
            {!isPhone && (
              <div {...stylex.props(s.time)}>
                <div {...stylex.props(s.timeMain)}>{item.when === null ? 'Not set' : clock(item.when)}</div>
                {item.when !== null && <div {...stylex.props(s.small)}>{countdown(item.when)}</div>}
              </div>
            )}
            <Tap xstyle={s.open} aria-expanded={isOpen} onClick={onToggle}>
              <Avatar name={item.name} size={32} alt="" style={{'--color-neutral': \`var(--color-background-\${item.tone})\`, '--color-text-secondary': \`var(--color-text-\${item.tone})\`} as CSSProperties} />
              <span {...stylex.props(s.grow)}>
                {isPhone && item.when !== null && (
                  <div {...stylex.props(s.phoneTime)}>
                    <span {...stylex.props(s.timeMain)}>{clock(item.when)}</span>
                    <span {...stylex.props(s.small)}>{countdown(item.when)}</span>
                  </div>
                )}
                <div {...stylex.props(s.who)}>
                  <span {...stylex.props(s.truncate)} style={{fontWeight: 500}}>{item.name}</span>
                  {item.people && (
                    <span title={\`\${item.people} people\`} {...stylex.props(s.small, s.people)}>
                      <Icon icon={UsersIcon} size="xsm" color="inherit" />
                      {item.people}
                    </span>
                  )}
                </div>
                <div {...stylex.props(s.truncate, s.line)}>
                  {item.subject}
                  {!isOpen && !isPhone && <span {...stylex.props(s.secondary)}>{'\\u2002'}{item.body.find(line => line.length > 24)}</span>}
                </div>
              </span>
            </Tap>
          </div>
          {there && (
            <div {...stylex.props(s.arrivalLine)}>
              <span {...stylex.props(s.arrival, there.problem != null && s.arrivalWarn)}>
                <SkyDial local={there.local} />
                Arrives {there.label}
              </span>
              {there.better !== null && (
                <Tap xstyle={s.better} title={\`Sends \${full(there.better)} your time\`} onClick={() => onMove(there.better!)}>
                  Send at 9:00 AM {weekday(dayOf(there.better + item.place.ahead * 60))} there
                </Tap>
              )}
            </div>
          )}
        </div>
        <div {...stylex.props(s.actions)}>
          {!isPhone && <IconButton label={labels.now} tooltip={labels.now} variant="ghost" icon={<Icon icon={nowIcon} size="sm" color="secondary" />} onClick={onNow} />}
          <Popover
            label={labels.move}
            placement="below"
            alignment="end"
            padding={0}
            width={320}
            isOpen={isPicking}
            onOpenChange={setIsPicking}
            content={
              isPicking ? (
                <WhenPicker
                  item={item}
                  onPick={when => {
                    setIsPicking(false);
                    onMove(when);
                  }}
                />
              ) : null
            }>
            <IconButton label={labels.move} variant="ghost" size={isPhone ? 'lg' : 'md'} icon={<Icon icon={isSnooze ? AlarmClockIcon : CalendarClockIcon} size="sm" color="secondary" />} />
          </Popover>
          {isPhone ? (
            <MoreMenu
              label={\`More for \${item.subject}\`}
              size="lg"
              alignment="end"
              items={[
                {label: labels.now, icon: nowIcon, onClick: onNow},
                {label: labels.cancel, icon: cancelIcon, onClick: onCancel},
              ]}
            />
          ) : (
            <IconButton label={labels.cancel} tooltip={labels.cancel} variant="ghost" icon={<Icon icon={cancelIcon} size="sm" color="secondary" />} onClick={onCancel} />
          )}
        </div>
      </div>
      {isOpen && (
        <div {...stylex.props(s.preview)}>
          {item.body.map((line, i) => <p key={i} {...stylex.props(s.para)}>{line}</p>)}
        </div>
      )}
    </li>
  );
}

// ============= PAGE =============

type TabId = 'scheduled' | 'snoozed' | 'drafts';

export default function ScheduledSendOutbox() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const showToast = useToast();
  const [items, setItems] = useState(ITEMS);
  const [tab, setTab] = useState<TabId>('scheduled');
  const [day, setDay] = useState<number | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<{item: Item; left: number} | null>({item: LEAVING, left: UNDO_SECONDS});

  const isCounting = leaving !== null && leaving.left > 0;
  useEffect(() => {
    if (!isCounting) return;
    const timer = setInterval(() => setLeaving(l => (l ? {...l, left: l.left - 1} : l)), 1000);
    return () => clearInterval(timer);
  }, [isCounting, leaving?.item.id]);
  const finish = useCallback(
    (item: Item) => {
      setLeaving(null);
      showToast({body: \`Sent to \${item.name}\`, uniqueID: 'later'});
    },
    [showToast],
  );
  useEffect(() => {
    if (leaving && leaving.left <= 0) finish(leaving.item);
  }, [leaving, finish]);

  const lists: Record<TabId, Item[]> = useMemo(
    () => ({
      scheduled: items.filter(i => i.kind === 'send' && i.when !== null),
      snoozed: items.filter(i => i.kind === 'snooze'),
      drafts: items.filter(i => i.kind === 'send' && i.when === null),
    }),
    [items],
  );
  const shown = lists[tab]
    .filter(i => day === null || tab === 'drafts' || (i.when !== null && dayOf(i.when) === day))
    .sort((a, b) => (a.when ?? 0) - (b.when ?? 0));
  const days = [...new Set(shown.map(i => (i.when === null ? -1 : dayOf(i.when))))];

  const withUndo = (body: string, next: Item[]) => {
    const before = items;
    setItems(next);
    const dismiss = showToast({
      body,
      autoHideDuration: 8000,
      uniqueID: 'later',
      endContent: <Button label="Undo" size="sm" onClick={() => { setItems(before); dismiss(); }} />,
    });
  };
  const move = (item: Item, when: number) => {
    if (day !== null && dayOf(when) !== day) setDay(null);
    withUndo(\`\${item.kind === 'snooze' ? 'Returns' : 'Sends'} \${full(when)}\`, items.map(i => (i.id === item.id ? {...i, when} : i)));
  };
  const now = (item: Item) => {
    if (item.kind === 'snooze') return withUndo('Moved to your inbox', items.filter(i => i.id !== item.id));
    setItems(items.filter(i => i.id !== item.id));
    setLeaving({item, left: UNDO_SECONDS});
  };
  const cancel = (item: Item) => {
    if (item.kind === 'snooze') return withUndo('Archived', items.filter(i => i.id !== item.id));
    if (item.when === null) return withUndo('Draft deleted', items.filter(i => i.id !== item.id));
    withUndo('Canceled and saved to drafts', items.map(i => (i.id === item.id ? {...i, when: null} : i)));
  };
  const undoSend = () => {
    if (!leaving) return;
    const {item} = leaving;
    setLeaving(null);
    const isBackOnSchedule = item.when !== null && item.when > NOW;
    setItems(list => [...list, {...item, when: isBackOnSchedule ? item.when : null}]);
    showToast({body: isBackOnSchedule ? \`Not sent. Still set for \${full(item.when!)}\` : 'Not sent. Saved to drafts', uniqueID: 'later'});
  };

  const empty: Record<TabId, {title: string; description: string}> = {
    scheduled: {title: 'Nothing is waiting to send', description: 'Messages you schedule appear here, in the order they leave.'},
    snoozed: {title: 'Nothing is snoozed', description: 'Snooze a message and it appears here until it returns.'},
    drafts: {title: 'No drafts', description: 'Sends you cancel are kept here.'},
  };
  const tabItem = (id: TabId, label: string): ReactNode => <SegmentedControlItem key={id} value={id} label={\`\${label} \${lists[id].length}\`} />;

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        padding={0}
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.bar)}>
              <div {...stylex.props(s.brand)}>
                <LaterMark />
                {isPhone ? <VisuallyHidden as="h1">Later</VisuallyHidden> : <Heading level={1} style={{fontSize: '1.0625rem'}}>Later</Heading>}
              </div>
              <SegmentedControl
                label="Mail"
                size={isPhone ? 'sm' : 'md'}
                value={tab}
                onChange={value => {
                  setTab(value as TabId);
                  setDay(null);
                  setOpenId(null);
                }}>
                {tabItem('scheduled', 'Scheduled')}
                {tabItem('snoozed', 'Snoozed')}
                {tabItem('drafts', 'Drafts')}
              </SegmentedControl>
              {!isPhone && <span {...stylex.props(s.small, s.now)}>Thu, Jul 2, 1:15 PM in San Francisco</span>}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} style={{overflow: 'hidden'}}>
            <div {...stylex.props(s.scroll)}>
              <div {...stylex.props(s.column)}>
                {leaving && leaving.left > 0 && (
                  <section aria-label="Sending" {...stylex.props(s.leaving)}>
                    <UndoRing left={leaving.left} />
                    <div {...stylex.props(s.grow)}>
                      <div {...stylex.props(s.truncate)} style={{fontWeight: 600}}>Sending to {leaving.item.name}</div>
                      <div {...stylex.props(s.truncate, s.secondary)}>{leaving.item.subject}</div>
                    </div>
                    {!isPhone && <Button label="Send now" variant="ghost" onClick={() => finish(leaving.item)} />}
                    <Button label="Undo" variant="primary" icon={<Icon icon={UndoIcon} size="sm" color="inherit" />} onClick={undoSend} />
                  </section>
                )}
                {tab !== 'drafts' && <WeekStrip items={lists[tab]} day={day} onDay={setDay} isPhone={isPhone} />}
                {days.map(d => (
                  <section key={d} aria-label={d < 0 ? 'Drafts' : dayName(d)}>
                    <div {...stylex.props(s.groupHead)}>
                      {d < 0 ? 'Drafts' : dayName(d)}
                      {d >= 0 && <span {...stylex.props(s.small)}>{d < 2 ? \`\${weekday(d).slice(0, 3)}, \` : ''}{monthDay(d)}</span>}
                    </div>
                    <ul {...stylex.props(s.sheet)} style={{listStyle: 'none', margin: 0, padding: 0}}>
                      {shown.filter(i => (i.when === null ? -1 : dayOf(i.when)) === d).map(item => (
                        <AgendaRow
                          key={item.id}
                          item={item}
                          isPhone={isPhone}
                          isOpen={openId === item.id}
                          onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                          onMove={when => move(item, when)}
                          onNow={() => now(item)}
                          onCancel={() => cancel(item)}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
                {shown.length === 0 && (
                  <EmptyState
                    style={{paddingBlock: 72}}
                    icon={<Icon icon={tab === 'snoozed' ? AlarmClockIcon : tab === 'drafts' ? FileTextIcon : CalendarClockIcon} size="lg" color="secondary" />}
                    title={day !== null ? \`Nothing on \${weekday(day)}\` : empty[tab].title}
                    description={day !== null ? 'Pick another day, or see the whole week.' : empty[tab].description}
                    actions={day !== null ? <Button label="Show the week" onClick={() => setDay(null)} /> : undefined}
                  />
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};