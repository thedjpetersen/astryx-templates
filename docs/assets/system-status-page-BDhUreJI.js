var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * System Status Page: the public answer to "is it you or is it me?"
 *
 * Frame: one 840px column. The answer comes first, in a sentence. Then the open
 * incident with its updates, then ninety days of bars for each service, then
 * what happened before. Subscribing opens a dialog.
 *
 * Pressing on a day opens what happened that day under its service. Services
 * with parts open to show each part. Response time has three ranges.
 *
 * Responsive contract:
 * - >640px: ninety day bars per service.
 * - <=640px: the last thirty days, so each bar stays wide enough to press.
 *
 * Fixture policy: ninety days ending July 12, 2026, with fixed bad days and
 * fixed response times. No clocks, randomness, or network.
 */

import {useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ChevronDownIcon} from 'lucide-react';

// ============= FIXTURES =============

type Health = 'up' | 'slow' | 'down';

interface BadDay {
  /** Days before today. */
  ago: number;
  health: 'slow' | 'down';
  minutes: number;
  why: string;
}

interface Service {
  id: string;
  name: string;
  now: Health;
  nowWord: string;
  bad: BadDay[];
  parts?: {name: string; now: Health; nowWord: string}[];
}

const DAYS = 90;
const TODAY_UTC = Date.UTC(2026, 6, 12);

const SERVICES: Service[] = [
  {
    id: 'chat',
    name: 'Chat',
    now: 'up',
    nowWord: 'Working',
    bad: [
      {ago: 33, health: 'down', minutes: 24, why: 'New chats failed to open after a bad deploy.'},
      {ago: 67, health: 'slow', minutes: 48, why: 'Replies took up to ten seconds to start.'},
    ],
  },
  {
    id: 'agents',
    name: 'Agent runs',
    now: 'slow',
    nowWord: 'Slow to start',
    bad: [
      {ago: 0, health: 'slow', minutes: 52, why: 'New runs in the US wait up to four minutes for a machine.'},
      {ago: 28, health: 'down', minutes: 95, why: 'No new runs could start. A storage server had filled up.'},
      {ago: 29, health: 'slow', minutes: 210, why: 'Runs started late while a storage server filled up.'},
      {ago: 59, health: 'slow', minutes: 36, why: 'Runs started late during a planned move.'},
    ],
    parts: [
      {name: 'US runs', now: 'slow', nowWord: 'Slow to start'},
      {name: 'EU runs', now: 'up', nowWord: 'Working'},
      {name: 'Scheduled runs', now: 'up', nowWord: 'Working'},
    ],
  },
  {
    id: 'api',
    name: 'API',
    now: 'up',
    nowWord: 'Working',
    bad: [{ago: 33, health: 'slow', minutes: 24, why: 'One in five requests failed after a bad deploy.'}],
    parts: [
      {name: 'Messages', now: 'up', nowWord: 'Working'},
      {name: 'Files', now: 'up', nowWord: 'Working'},
      {name: 'Webhooks', now: 'up', nowWord: 'Working'},
    ],
  },
  {
    id: 'files',
    name: 'Files and search',
    now: 'up',
    nowWord: 'Working',
    bad: [
      {ago: 11, health: 'slow', minutes: 71, why: 'New files took up to an hour to show up in search.'},
      {ago: 75, health: 'slow', minutes: 18, why: 'Uploads over 50 MB failed.'},
    ],
  },
  {id: 'signin', name: 'Sign-in', now: 'up', nowWord: 'Working', bad: []},
];

const INCIDENT = {
  title: 'The US is short on machines',
  since: '1:05 PM',
  updates: [
    {
      at: '1:48 PM',
      stage: 'Fixing',
      text: 'We are adding machines. Waits are down from four minutes to about two. Runs that already started are not affected.',
    },
    {
      at: '1:22 PM',
      stage: 'Found it',
      text: 'A routine update took more machines out of service at once than it should have. We stopped the update.',
    },
    {
      at: '1:05 PM',
      stage: 'Looking',
      text: 'New agent runs in the US are waiting longer than usual for a machine. Chat and the API are fine.',
    },
  ],
};

const HISTORY = [
  {
    day: 'July 1',
    title: 'New files were missing from search',
    length: '1 hr 11 min',
    text: 'The search index fell behind after a large import. Files were safe the whole time. The index now has its own queue for imports.',
  },
  {
    day: 'June 14',
    title: 'Agent runs could not start',
    length: '1 hr 35 min',
    text: 'A storage server filled up because old run logs were not being removed. They now go after 30 days, and we get a page at 70% full.',
  },
  {
    day: 'June 9',
    title: 'Chats would not open',
    length: '24 min',
    text: 'A deploy shipped with a missing setting. We rolled it back. Deploys now stop if any setting is missing.',
  },
];

type Range = 'day' | 'week' | 'month';

const SPEED: Record<Range, {now: string; label: string[]; points: number[]}> = {
  day: {
    now: '0.62 s',
    label: ['2 PM yesterday', '2 AM', 'now'],
    points: [58, 60, 59, 62, 61, 57, 55, 52, 50, 49, 48, 49, 51, 54, 58, 61, 63, 64, 62, 66, 71, 69, 64, 62],
  },
  week: {
    now: '0.59 s',
    label: ['July 6', 'July 9', 'today'],
    points: [57, 54, 60, 63, 58, 52, 55, 61, 64, 60, 57, 55, 62, 59, 56, 58, 65, 61, 57, 54, 59, 62],
  },
  month: {
    now: '0.64 s',
    label: ['June 13', 'June 27', 'today'],
    points: [82, 96, 74, 70, 69, 71, 68, 66, 67, 65, 64, 66, 63, 62, 64, 61, 60, 63, 78, 66, 61, 60, 59, 61, 60, 58, 59, 61, 60, 62],
  },
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ============= LOGIC =============

function dayName(ago: number): string {
  if (ago === 0) return 'Today';
  const date = new Date(TODAY_UTC - ago * 86400000);
  return \`\${MONTHS[date.getUTCMonth()]} \${date.getUTCDate()}\`;
}

function howLong(minutes: number): string {
  if (minutes < 60) return \`\${minutes} min\`;
  const rest = minutes % 60;
  return \`\${Math.floor(minutes / 60)} hr\${rest === 0 ? '' : \` \${rest} min\`}\`;
}

/** Only full outages count against uptime. */
function uptime(service: Service, days: number): string {
  const lost = service.bad
    .filter(day => day.health === 'down' && day.ago < days)
    .reduce((sum, day) => sum + day.minutes, 0);
  const share = 100 - (lost / (days * 1440)) * 100;
  return share === 100 ? '100%' : \`\${(Math.floor(share * 100) / 100).toFixed(2)}%\`;
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#1F2A37, #EEF1F5)',
  '--color-text-accent': 'light-dark(#1F2A37, #EEF1F5)',
  '--color-icon-accent': 'light-dark(#1F2A37, #EEF1F5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #161B22)',
  '--color-accent-muted': 'light-dark(#E6EAF0, #2A313B)',
  '--color-background-body': 'light-dark(#FFFFFF, #12161B)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1F26)',
  '--color-background-popover': 'light-dark(#FFFFFF, #20262E)',
  '--color-text-primary': 'light-dark(#1A222C, #E7EBF0)',
  '--color-text-secondary': 'light-dark(#5A6675, #A1ACBA)',
  '--color-border': 'light-dark(#E4E8ED, #2A313A)',
  '--color-border-emphasized': 'light-dark(#C5CDD7, #434D5A)',
  '--color-neutral': 'light-dark(#EBEEF2, #2A313B)',
  '--ss-up': 'light-dark(#3BA776, #45B883)',
  '--ss-up-ink': 'light-dark(#1B7049, #6BD3A1)',
  '--ss-slow': 'light-dark(#F0A92E, #F2B345)',
  '--ss-slow-ink': 'light-dark(#885600, #F6C76E)',
  '--ss-slow-wash': 'light-dark(#FEF5E1, #2E2614)',
  '--ss-down': 'light-dark(#DC4B41, #F0695F)',
  '--ss-down-ink': 'light-dark(#B12B22, #FF9F97)',
  '--ss-sun': 'light-dark(#F0A92E, #F2B345)',
} as CSSProperties;

const pulse = stylex.keyframes({
  from: {transform: 'scale(1)', opacity: 0.5},
  to: {transform: 'scale(2.4)', opacity: 0},
});
const unfold = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-4px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  page: {
    minHeight: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: 1.5,
  },
  column: {
    maxWidth: 840,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
  },
  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 72},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 650},
  grow: {flex: 1, minWidth: 0},
  svg: {display: 'block', flexShrink: 0},

  // ---- answer ----
  hero: {paddingBlock: {default: '44px 36px', [PHONE]: '20px 24px'}},
  h1: {
    margin: 0,
    maxWidth: '16ch',
    fontSize: {default: 46, [PHONE]: 32},
    lineHeight: 1.08,
    fontWeight: 680,
    letterSpacing: '-0.028em',
    textWrap: 'balance',
  },
  heroSlow: {
    color: 'inherit',
    textDecorationLine: 'underline',
    textDecorationColor: 'var(--ss-slow)',
    textDecorationThickness: 5,
    textUnderlineOffset: 7,
  },
  heroSub: {margin: '16px 0 0', fontSize: 16, color: 'var(--color-text-secondary)'},

  // ---- incident ----
  incident: {
    borderRadius: 14,
    padding: {default: '22px 26px 24px', [PHONE]: '18px 16px'},
    backgroundColor: 'var(--ss-slow-wash)',
  },
  incidentTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 14px'},
  incidentTitle: {margin: 0, fontSize: 19, lineHeight: 1.35, fontWeight: 650, letterSpacing: '-0.01em'},
  incidentSince: {color: 'var(--ss-slow-ink)', fontWeight: 600},
  updates: {margin: '16px 0 0', padding: 0, listStyle: 'none'},
  update: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {default: '14px 76px minmax(0, 1fr)', [PHONE]: '14px minmax(0, 1fr)'},
    gap: '2px 14px',
    paddingBottom: 16,
    animationName: {default: unfold, [REDUCED]: 'none'},
    animationDuration: '180ms',
  },
  updateLast: {paddingBottom: 0},
  node: {position: 'relative', gridRow: {default: 'auto', [PHONE]: '1 / 3'}},
  dot: {
    position: 'absolute',
    top: 6,
    left: 1,
    width: 12,
    height: 12,
    borderRadius: 9,
    boxSizing: 'border-box',
    backgroundColor: 'var(--ss-slow-wash)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--ss-slow)',
  },
  dotNow: {backgroundColor: 'var(--ss-slow)'},
  dotPulse: {
    position: 'absolute',
    top: 6,
    left: 1,
    width: 12,
    height: 12,
    borderRadius: 9,
    backgroundColor: 'var(--ss-slow)',
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '1.8s',
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
  },
  thread: {
    position: 'absolute',
    top: 18,
    bottom: -22,
    left: 6,
    width: 2,
    backgroundColor: 'var(--ss-slow)',
    opacity: 0.45,
  },
  updateAt: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  stage: {fontWeight: 650},
  more: {
    marginTop: 14,
    marginInlineStart: 28,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    fontWeight: 600,
    textDecorationLine: 'underline',
    textDecorationColor: 'var(--ss-slow)',
    textUnderlineOffset: 4,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },

  // ---- services ----
  section: {paddingTop: {default: 56, [PHONE]: 40}},
  sectionTop: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: '4px 16px',
  },
  h2: {margin: 0, fontSize: 22, lineHeight: 1.3, fontWeight: 650, letterSpacing: '-0.014em'},
  quiet: {color: 'var(--color-text-secondary)'},
  service: {
    paddingBlock: 20,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  serviceTop: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 28, marginBottom: 10},
  serviceName: {margin: 0, fontSize: 16, fontWeight: 600},
  open: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    borderRadius: 4,
  },
  chevron: {
    display: 'inline-flex',
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  chevronOpen: {transform: 'rotate(180deg)'},
  state: {display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 600, whiteSpace: 'nowrap'},
  up: {color: 'var(--ss-up-ink)'},
  slow: {color: 'var(--ss-slow-ink)'},
  down: {color: 'var(--ss-down-ink)'},
  days: {display: 'flex', height: 36},
  day: {
    display: 'block',
    flex: 1,
    minWidth: 0,
    padding: 0,
    paddingInline: {default: 1, [PHONE]: 1.5},
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
    borderRadius: 3,
    opacity: {default: 1, ':hover': {default: null, [HOVER]: 0.65}},
  },
  tick: {
    display: 'block',
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'transform',
    transitionDuration: '120ms',
  },
  tickUp: {backgroundColor: 'var(--ss-up)'},
  tickSlow: {backgroundColor: 'var(--ss-slow)'},
  tickDown: {backgroundColor: 'var(--ss-down)'},
  tickOn: {transform: 'scaleY(1.22)', boxShadow: '0 0 0 2px var(--color-text-primary)'},
  scale: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: 8,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  note: {
    display: 'grid',
    gridTemplateColumns: {default: '148px minmax(0, 1fr)', [PHONE]: '1fr'},
    gap: '2px 16px',
    marginTop: 14,
    animationName: {default: unfold, [REDUCED]: 'none'},
    animationDuration: '160ms',
  },
  noteDay: {fontWeight: 600},
  parts: {display: 'grid', gap: 2, margin: '14px 0 0', padding: 0, listStyle: 'none'},
  part: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 34, paddingInlineStart: 14},

  // ---- speed ----
  speedNow: {
    display: 'block',
    marginTop: 18,
    fontSize: {default: 38, [PHONE]: 32},
    lineHeight: 1.1,
    fontWeight: 650,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  chartBox: {position: 'relative', marginTop: 20},
  chartTop: {
    position: 'absolute',
    top: 3,
    insetInlineEnd: 0,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  chart: {display: 'block', width: '100%', height: 132, overflow: 'visible'},
  chartAxis: {display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 13, color: 'var(--color-text-secondary)'},

  // ---- history ----
  past: {
    display: 'grid',
    gridTemplateColumns: {default: '148px minmax(0, 1fr)', [PHONE]: '1fr'},
    gap: '2px 16px',
    paddingBlock: 20,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  pastTitle: {margin: 0, fontSize: 16, fontWeight: 600},
  pastText: {margin: '6px 0 0', fontSize: 15, lineHeight: 1.5, maxWidth: '62ch', textWrap: 'pretty'},
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 20px',
    paddingBlock: '36px 48px',
    color: 'var(--color-text-secondary)',
  },

  // ---- dialog ----
  form: {display: 'grid', gap: 18, paddingTop: 12, paddingInline: 8, paddingBottom: 4},
  picks: {display: 'grid', gap: 10, margin: 0, padding: 0, borderWidth: 0},
  legend: {padding: 0, marginBottom: 10, fontWeight: 600, fontSize: 14},
  actions: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  sent: {display: 'grid', justifyItems: 'center', gap: 6, paddingBlock: 20, textAlign: 'center'},
  sentTitle: {fontSize: 18, fontWeight: 650},
});

// ============= PIECES =============

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden {...stylex.props(s.svg)}>
      <path d="M5 19a9 9 0 0 1 18 0z" fill="var(--ss-sun)" />
      <path
        d="M2 23h24M14 3v3M4.2 8.2l2.1 2.1M23.8 8.2l-2.1 2.1"
        stroke="var(--color-text-primary)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StateGlyph({health}: {health: Health}) {
  const d = {up: 'M4.5 8.2 7 10.7l4.5-5', slow: 'M8 4.5V8l2.5 1.7', down: 'M5.3 5.3l5.4 5.4m0-5.4-5.4 5.4'}[health];
  const fill = {up: 'var(--ss-up)', slow: 'var(--ss-slow)', down: 'var(--ss-down)'}[health];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden {...stylex.props(s.svg)}>
      <circle cx="8" cy="8" r="8" fill={fill} />
      <path d={d} fill="none" stroke="var(--color-background-body)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function State({health, word}: {health: Health; word: string}) {
  return (
    <span {...stylex.props(s.state, health === 'up' ? s.up : health === 'slow' ? s.slow : s.down)}>
      <StateGlyph health={health} />
      {word}
    </span>
  );
}

function ServiceRow({service, days}: {service: Service; days: number}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const bad = service.bad.find(day => day.ago === picked);
  return (
    <li {...stylex.props(s.service)}>
      <div {...stylex.props(s.serviceTop)}>
        <h3 {...stylex.props(s.serviceName)}>
          {service.parts ? (
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setIsOpen(!isOpen)}
              {...stylex.props(s.open)}>
              {service.name}
              <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                <Icon icon={ChevronDownIcon} size="sm" color="secondary" />
              </span>
            </button>
          ) : (
            service.name
          )}
        </h3>
        <span {...stylex.props(s.grow)} />
        <State health={service.now} word={service.nowWord} />
      </div>
      <div role="group" aria-label={\`\${service.name}, last \${days} days\`} {...stylex.props(s.days)}>
        {Array.from({length: days}, (_, i) => {
          const ago = days - 1 - i;
          const day = service.bad.find(item => item.ago === ago);
          const isOn = picked === ago;
          const word = day ? (day.health === 'down' ? 'outage' : 'slow') : 'no problems';
          return (
            <button
              key={ago}
              type="button"
              tabIndex={day || ago === 0 ? 0 : -1}
              aria-pressed={isOn}
              aria-label={\`\${dayName(ago)}: \${word}\`}
              title={\`\${dayName(ago)}: \${day ? \`\${word} for \${howLong(day.minutes)}\` : word}\`}
              onClick={() => setPicked(isOn ? null : ago)}
              {...stylex.props(s.day)}>
              <span
                {...stylex.props(
                  s.tick,
                  !day && s.tickUp,
                  day?.health === 'slow' && s.tickSlow,
                  day?.health === 'down' && s.tickDown,
                  isOn && s.tickOn,
                )}
              />
            </button>
          );
        })}
      </div>
      <div {...stylex.props(s.scale)}>
        <span>{days} days ago</span>
        <span>{uptime(service, days)} up</span>
        <span>Today</span>
      </div>
      {picked !== null && (
        <div key={picked} role="status" {...stylex.props(s.note)}>
          <span {...stylex.props(s.noteDay)}>{dayName(picked)}</span>
          {bad ? (
            <span>
              {bad.why}{' '}
              <span {...stylex.props(bad.health === 'down' ? s.down : s.slow, s.noteDay)}>
                {howLong(bad.minutes)}
                {picked === 0 && ' so far'}
              </span>
            </span>
          ) : (
            <span {...stylex.props(s.quiet)}>No problems.</span>
          )}
        </div>
      )}
      {isOpen && service.parts && (
        <ul {...stylex.props(s.parts)}>
          {service.parts.map(part => (
            <li key={part.name} {...stylex.props(s.part)}>
              <span {...stylex.props(s.grow)}>{part.name}</span>
              <State health={part.now} word={part.nowWord} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function SpeedChart({range}: {range: Range}) {
  const {points, label} = SPEED[range];
  const step = 800 / (points.length - 1);
  const y = (value: number) => 132 - (value / 100) * 132;
  const line = points.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${(i * step).toFixed(1)} \${y(value).toFixed(1)}\`).join('');
  return (
    <div {...stylex.props(s.chartBox)}>
      <span {...stylex.props(s.chartTop)}>1 s</span>
      <svg
        viewBox="0 0 800 132"
        preserveAspectRatio="none"
        role="img"
        aria-label={\`First reply time, now \${SPEED[range].now}\`}
        {...stylex.props(s.chart)}>
        {[0, 0.5, 1].map(at => (
          <path
            key={at}
            d={\`M0 \${132 - at * 132}h800\`}
            stroke="var(--color-border)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={\`\${line}L800 132L0 132Z\`} fill="var(--ss-up)" opacity="0.14" />
        <path
          d={line}
          fill="none"
          stroke="var(--ss-up)"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div {...stylex.props(s.chartAxis)}>
        {label.map(text => (
          <span key={text}>{text}</span>
        ))}
      </div>
    </div>
  );
}

function SubscribeDialog({isOpen, onOpenChange}: {isOpen: boolean; onOpenChange: (isOpen: boolean) => void}) {
  const [email, setEmail] = useState('');
  const [picked, setPicked] = useState<string[]>(SERVICES.map(item => item.id));
  const [hasTried, setHasTried] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const isValid = /^\\S+@\\S+\\.\\S+$/.test(email.trim());

  function send() {
    setHasTried(true);
    if (isValid && picked.length > 0) setIsSent(true);
  }
  function close(next: boolean) {
    onOpenChange(next);
    if (!next) {
      setIsSent(false);
      setHasTried(false);
    }
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} width={420} purpose="form">
      <DialogHeader title={isSent ? '' : 'Get email updates'} onOpenChange={close} />
      {isSent ? (
        <div role="status" {...stylex.props(s.sent)}>
          <BrandMark />
          <span {...stylex.props(s.sentTitle)}>Check your inbox</span>
          <span {...stylex.props(s.quiet)}>We sent a link to {email.trim()}. Open it to finish.</span>
        </div>
      ) : (
        <div {...stylex.props(s.form)}>
          <TextInput
            label="Email"
            type="email"
            width="100%"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={setEmail}
            onEnter={send}
            status={hasTried && !isValid ? {type: 'error', message: 'Enter an email address.'} : undefined}
          />
          <fieldset {...stylex.props(s.picks)}>
            <legend {...stylex.props(s.legend)}>
              {hasTried && picked.length === 0 ? 'Pick at least one' : 'Tell me about'}
            </legend>
            {SERVICES.map(service => (
              <CheckboxInput
                key={service.id}
                label={service.name}
                value={picked.includes(service.id)}
                onChange={isOn =>
                  setPicked(all => (isOn ? [...all, service.id] : all.filter(id => id !== service.id)))
                }
              />
            ))}
          </fieldset>
          <div {...stylex.props(s.actions)}>
            <Button label="Cancel" variant="ghost" onClick={() => close(false)} />
            <Button label="Subscribe" variant="primary" onClick={send} />
          </div>
        </div>
      )}
    </Dialog>
  );
}

// ============= PAGE =============

export default function SystemStatusPage() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [range, setRange] = useState<Range>('day');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const days = isPhone ? 30 : DAYS;
  const updates = useMemo(() => (showsAll ? INCIDENT.updates : INCIDENT.updates.slice(0, 1)), [showsAll]);
  const fine = SERVICES.filter(service => service.now === 'up').length;

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <div {...stylex.props(s.column)}>
        <header {...stylex.props(s.bar)}>
          <span {...stylex.props(s.brand)}>
            <BrandMark />
            Lumen status
          </span>
          <span {...stylex.props(s.grow)} />
          <Button label="Subscribe" variant="primary" onClick={() => setIsSubscribing(true)} />
        </header>

        <main>
          <div {...stylex.props(s.hero)}>
            <h1 {...stylex.props(s.h1)}>
              Agent runs are <span {...stylex.props(s.heroSlow)}>slow to start</span>
            </h1>
            <p {...stylex.props(s.heroSub)}>The other {fine} services are working. Checked at 1:57 PM Pacific.</p>
          </div>

          <section aria-labelledby="ss-now" {...stylex.props(s.incident)}>
            <div {...stylex.props(s.incidentTop)}>
              <h2 id="ss-now" {...stylex.props(s.incidentTitle)}>
                {INCIDENT.title}
              </h2>
              <span {...stylex.props(s.grow)} />
              <span {...stylex.props(s.incidentSince)}>Since {INCIDENT.since}</span>
            </div>
            <ol {...stylex.props(s.updates)}>
              {updates.map((update, i) => {
                const isLast = i === updates.length - 1;
                return (
                  <li key={update.at} {...stylex.props(s.update, isLast && s.updateLast)}>
                    <span {...stylex.props(s.node)}>
                      {!isLast && <span {...stylex.props(s.thread)} />}
                      {i === 0 && <span {...stylex.props(s.dotPulse)} />}
                      <span {...stylex.props(s.dot, i === 0 && s.dotNow)} />
                    </span>
                    <span {...stylex.props(s.updateAt)}>{update.at}</span>
                    <span>
                      <span {...stylex.props(s.stage)}>{update.stage}.</span> {update.text}
                    </span>
                  </li>
                );
              })}
            </ol>
            <button type="button" onClick={() => setShowsAll(!showsAll)} {...stylex.props(s.more)}>
              {showsAll ? 'Show only the latest' : \`\${INCIDENT.updates.length - 1} earlier updates\`}
            </button>
          </section>

          <section aria-labelledby="ss-services" {...stylex.props(s.section)}>
            <div {...stylex.props(s.sectionTop)}>
              <h2 id="ss-services" {...stylex.props(s.h2)}>
                Last {days} days
              </h2>
              <span {...stylex.props(s.quiet)}>Press a day to see what happened</span>
            </div>
            <ul {...stylex.props(s.updates)}>
              {SERVICES.map(service => (
                <ServiceRow key={service.id} service={service} days={days} />
              ))}
            </ul>
          </section>

          <section aria-labelledby="ss-speed" {...stylex.props(s.section)}>
            <div {...stylex.props(s.sectionTop)}>
              <h2 id="ss-speed" {...stylex.props(s.h2)}>
                Time to first reply
              </h2>
              <SegmentedControl label="Range" size="sm" value={range} onChange={value => setRange(value as Range)}>
                <SegmentedControlItem value="day" label="Day" />
                <SegmentedControlItem value="week" label="Week" />
                <SegmentedControlItem value="month" label="Month" />
              </SegmentedControl>
            </div>
            <span {...stylex.props(s.speedNow)}>{SPEED[range].now}</span>
            <SpeedChart range={range} />
          </section>

          <section aria-labelledby="ss-past" {...stylex.props(s.section)}>
            <h2 id="ss-past" {...stylex.props(s.h2)}>
              Before this
            </h2>
            {HISTORY.map(item => (
              <article key={item.day} {...stylex.props(s.past)}>
                <span {...stylex.props(s.quiet)}>
                  {item.day}, {item.length}
                </span>
                <div>
                  <h3 {...stylex.props(s.pastTitle)}>{item.title}</h3>
                  <p {...stylex.props(s.pastText)}>{item.text}</p>
                </div>
              </article>
            ))}
          </section>
        </main>

        <footer {...stylex.props(s.foot)}>
          <span>Times are Pacific.</span>
          <span>Uptime counts full outages, not slow periods.</span>
        </footer>
      </div>
      <SubscribeDialog isOpen={isSubscribing} onOpenChange={setIsSubscribing} />
    </div>
  );
}
`;export{e as default};