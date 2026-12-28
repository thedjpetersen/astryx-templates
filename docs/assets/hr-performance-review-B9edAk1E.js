var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Performance Reviews — a manager writes six reviews and sees where each one
 * lands before calibration. Shown for the Platform team at Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, due date, how many are finished) | LayoutPanel
 * start 256: six reports | LayoutContent: five skills on one scale, peer
 * quotes, written feedback, and a pinned submit bar | LayoutPanel end 340:
 * everyone in Engineering on one curve.
 *
 * One scale carries three views. Peers are a band, the report’s own rating is
 * a ring, and yours is the solid mark you place. Each rating moves the report
 * up or down the curve straight away.
 *
 * Responsive contract:
 * - >=1200px: reports, review, and curve together.
 * - 760 to 1199px: the curve moves below the written feedback.
 * - <760px: reports become a selector and each scale sits under its skill.
 *
 * Container policy: rows and one column. No cards. The curve is the only
 * chart.
 *
 * Fixture policy: a fixed Friday, July 3, 2026, and 48 engineers. No clocks or
 * randomness.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckIcon} from 'lucide-react';

// ============= SCALE =============

type SkillId = 'craft' | 'ownership' | 'teamwork' | 'writing' | 'leading';
const SKILLS: Array<{id: SkillId; name: string; detail: string}> = [
  {id: 'craft', name: 'Craft', detail: 'Work that holds up after launch'},
  {id: 'ownership', name: 'Ownership', detail: 'Sees things through to the end'},
  {id: 'teamwork', name: 'Teamwork', detail: 'Makes others better at their jobs'},
  {id: 'writing', name: 'Communication', detail: 'Clear, early, and kind'},
  {id: 'leading', name: 'Leadership', detail: 'Gives others room to grow'},
];
const LEVELS = ['Below', 'Growing', 'On track', 'Strong', 'Exceptional'];

function levelOf(score: number): number {
  if (score < 1.7) return 0;
  if (score < 2.5) return 1;
  if (score < 3.5) return 2;
  if (score < 4.5) return 3;
  return 4;
}

type Ratings = Partial<Record<SkillId, number>>;
const rate = (values: number[]): Ratings =>
  Object.fromEntries(values.map((value, index) => [SKILLS[index].id, value]));
const ratedCount = (ratings: Ratings) => SKILLS.filter(skill => ratings[skill.id]).length;
function average(ratings: Ratings): number | null {
  if (ratedCount(ratings) < SKILLS.length) return null;
  const sum = SKILLS.reduce((total, skill) => total + (ratings[skill.id] ?? 0), 0);
  return Math.round((sum / SKILLS.length) * 10) / 10;
}

// ============= REPORTS =============

interface Quote {
  who: string;
  role: string;
  text: string;
}
interface Report {
  id: string;
  name: string;
  job: string;
  mine: Ratings;
  self: Ratings;
  /** Lowest and highest peer rating for each skill, in order. */
  peers: Array<[number, number]>;
  quotes: Quote[];
  well: string;
  next: string;
  isSubmitted: boolean;
}

const REPORTS: Report[] = [
  {
    id: 'ben',
    name: 'Ben Carter',
    job: 'Platform engineer, two years on the team',
    mine: {craft: 4, ownership: 4, teamwork: 3},
    self: rate([4, 5, 3, 4, 3]),
    peers: [
      [4, 5],
      [3, 4],
      [3, 4],
      [2, 3],
      [2, 3],
    ],
    quotes: [
      {who: 'Nadia Rahman', role: 'Works with Ben every day', text: 'Ben found the cache bug nobody else could, and wrote it up so we would never hit it again.'},
      {who: 'Sofia Ortiz', role: 'Design lead', text: 'I sometimes learn about a delay on the day itself. A note two days earlier would help a lot.'},
      {who: 'Leah Zhang', role: 'Same team', text: 'He stays with a problem until it is really fixed. I trust anything he ships.'},
    ],
    well: 'You moved the build cache to regional storage without a single outage, and builds now finish in under four minutes.',
    next: '',
    isSubmitted: false,
  },
  {
    id: 'yuki',
    name: 'Yuki Mori',
    job: 'Platform engineer, joined in January',
    mine: {},
    self: rate([3, 3, 4, 3, 2]),
    peers: [
      [3, 4],
      [3, 3],
      [4, 5],
      [3, 4],
      [2, 3],
    ],
    quotes: [
      {who: 'Omar Haddad', role: 'Yuki’s buddy', text: 'Yuki asked the questions we had all stopped asking. Our setup guide is half as long now.'},
      {who: 'Ben Carter', role: 'Same team', text: 'A calm person to be on call with, even in the first month.'},
    ],
    well: '',
    next: '',
    isSubmitted: false,
  },
  {
    id: 'grace',
    name: 'Grace Owusu',
    job: 'Staff engineer, six years on the team',
    mine: {},
    self: rate([5, 4, 4, 4, 4]),
    peers: [
      [4, 5],
      [4, 5],
      [3, 5],
      [4, 4],
      [4, 5],
    ],
    quotes: [
      {who: 'Priya Raman', role: 'Head of Engineering', text: 'Grace changed how three teams plan their quarter, and did it without a single mandate.'},
      {who: 'Leah Zhang', role: 'Same team', text: 'Her reviews are where I learned most of what I know about failure.'},
    ],
    well: '',
    next: '',
    isSubmitted: false,
  },
  {
    id: 'leah',
    name: 'Leah Zhang',
    job: 'Senior platform engineer, three years on the team',
    mine: rate([4, 5, 4, 4, 4]),
    self: rate([4, 4, 4, 4, 3]),
    peers: [
      [4, 5],
      [4, 5],
      [3, 4],
      [4, 5],
      [3, 4],
    ],
    quotes: [
      {who: 'Priya Raman', role: 'Head of Engineering', text: 'Leah ran the preview rollout with clear steps and no surprises.'},
      {who: 'Sofia Ortiz', role: 'Design lead', text: 'Previews changed how Design reviews work. We catch problems a day earlier.'},
    ],
    well: 'All eleven teams now review work on a live preview, one more than we planned for.',
    next: 'Pick one person to grow into the on-call lead, and hand it over by October.',
    isSubmitted: true,
  },
  {
    id: 'omar',
    name: 'Omar Haddad',
    job: 'Platform engineer, two years on the team',
    mine: rate([3, 3, 4, 3, 2]),
    self: rate([3, 4, 4, 3, 3]),
    peers: [
      [3, 4],
      [3, 3],
      [4, 5],
      [3, 4],
      [2, 3],
    ],
    quotes: [{who: 'Yuki Mori', role: 'Joined in January', text: 'Omar made my first month easy. He answered everything, usually with a drawing.'}],
    well: 'New people get to their first change in two days now, down from six.',
    next: 'Lead one project from the first plan to launch.',
    isSubmitted: true,
  },
  {
    id: 'nadia',
    name: 'Nadia Rahman',
    job: 'Senior platform engineer, four years on the team',
    mine: rate([4, 3, 3, 3, 3]),
    self: rate([4, 4, 3, 4, 3]),
    peers: [
      [4, 4],
      [3, 4],
      [3, 4],
      [3, 3],
      [2, 4],
    ],
    quotes: [{who: 'Ben Carter', role: 'Works with Nadia every day', text: 'She teaches in every review she writes. My code is better for it.'}],
    well: 'The staging clean-up cut false alarms by a third.',
    next: 'Say no to one thing a month, and tell me what it was.',
    isSubmitted: true,
  },
];

// ============= CALIBRATION =============

/** The other 42 engineers, counted at each average from 1.0 to 5.0. */
const OTHERS: Record<string, number> = {
  '1.6': 1,
  '2.0': 1,
  '2.2': 2,
  '2.4': 3,
  '2.6': 3,
  '2.8': 5,
  '3.0': 6,
  '3.2': 6,
  '3.4': 5,
  '3.6': 4,
  '3.8': 3,
  '4.0': 2,
  '4.2': 1,
};
const BINS = Array.from({length: 21}, (_, index) => (5 - index * 0.2).toFixed(1));
const OTHERS_SUM = Object.entries(OTHERS).reduce((sum, [score, count]) => sum + Number(score) * count, 0);
const OTHERS_COUNT = Object.values(OTHERS).reduce((sum, count) => sum + count, 0);
/** The spread the company expects, as dots at each average. */
const expected = (score: number) => 6.6 * Math.exp(-((score - 3.1) ** 2) / (2 * 0.62 ** 2));

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5637A8, #C6B5FF)',
  '--color-text-accent': 'light-dark(#5637A8, #C6B5FF)',
  '--color-icon-accent': 'light-dark(#5637A8, #C6B5FF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D0F45)',
  '--color-accent-muted': 'light-dark(rgba(86, 55, 168, 0.09), rgba(198, 181, 255, 0.15))',
  '--color-background-body': 'light-dark(#F6F5F9, #121117)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A1920)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A1920)',
  '--color-text-secondary': 'light-dark(#605D6E, #AAA6B8)',
  '--color-border': 'light-dark(#E5E2EC, #31303B)',
  '--color-border-emphasized': 'light-dark(#CBC7D6, #4C4A5A)',
  '--color-neutral': 'light-dark(rgba(60, 45, 100, 0.07), rgba(232, 226, 255, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(60, 45, 100, 0.045), rgba(255, 255, 255, 0.055))',
  '--color-track': 'light-dark(#DAD6E4, #42404F)',
  '--pr-peers': 'light-dark(#BFE3DC, #245049)',
  '--pr-self': 'light-dark(#C2620A, #FFB566)',
  '--pr-ok': 'light-dark(#1D6B45, #86D7AC)',
  '--pr-dot': 'light-dark(#B5AFC6, #5D596E)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 36},
  mark: {width: 32, height: 32, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  ok: {color: 'var(--pr-ok)', fontWeight: 600},
  pips: {display: 'flex', gap: 4},
  pip: {width: {default: 22, [PHONE]: 14}, height: 6, borderRadius: 3, backgroundColor: 'var(--color-track)'},
  pipOn: {backgroundColor: 'var(--color-accent)'},

  // ---- reports ----
  rows: {listStyle: 'none', margin: 0, padding: 8, display: 'grid', gap: 2},
  row: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 11,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  rowName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},

  // ---- review ----
  main: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: 'var(--color-background-surface)',
  },
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin'},
  column: {
    maxWidth: 800,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 28, [PHONE]: 16},
  },
  titleRow: {display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16},
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [PHONE]: 24},
    lineHeight: {default: '35px', [PHONE]: '31px'},
    fontWeight: 650,
    letterSpacing: '-0.018em',
  },
  lead: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  overall: {flexShrink: 0, textAlign: 'end'},
  overallWord: {
    display: 'block',
    fontSize: 20,
    lineHeight: '30px',
    fontWeight: 650,
    letterSpacing: '-0.01em',
    paddingBlockStart: 3,
  },
  section: {marginBlockStart: 32},
  sectionTitle: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 650},

  // ---- scales ----
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 4,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {display: 'inline-flex', alignItems: 'center', gap: 7},
  legendYou: {width: 14, height: 14, borderRadius: 7, backgroundColor: 'var(--color-accent)'},
  legendSelf: {
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: 7,
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--pr-self)',
  },
  legendPeers: {width: 22, height: 12, borderRadius: 6, backgroundColor: 'var(--pr-peers)'},
  scaleHead: {
    display: 'grid',
    gridTemplateColumns: {default: '220px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 20,
    alignItems: 'end',
    marginBlockStart: 20,
    paddingBlockEnd: 4,
  },
  levels: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    justifyItems: 'center',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  skill: {
    display: 'grid',
    gridTemplateColumns: {default: '220px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 20,
    rowGap: 4,
    alignItems: 'center',
    paddingBlock: 8,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  skillName: {fontSize: 15, lineHeight: '20px', fontWeight: 600},
  scale: {position: 'relative', height: 40},
  rail: {
    position: 'absolute',
    insetInline: '10%',
    insetBlockStart: 19,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'var(--color-track)',
  },
  band: {
    position: 'absolute',
    insetBlockStart: 8,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'var(--pr-peers)',
  },
  picks: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  },
  pick: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  tick: {width: 8, height: 8, borderRadius: 4, backgroundColor: 'var(--color-border-emphasized)'},
  mine: {
    position: 'absolute',
    insetBlockStart: 9,
    width: 22,
    height: 22,
    marginInlineStart: -11,
    borderRadius: 11,
    backgroundColor: 'var(--color-accent)',
    pointerEvents: 'none',
    transitionProperty: 'inset-inline-start',
    transitionDuration: {default: '220ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  self: {
    position: 'absolute',
    insetBlockStart: 5,
    width: 30,
    height: 30,
    marginInlineStart: -15,
    boxSizing: 'border-box',
    borderRadius: 15,
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--pr-self)',
    pointerEvents: 'none',
  },

  // ---- words ----
  quotes: {listStyle: 'none', margin: 0, marginBlockStart: 6, padding: 0},
  quote: {
    display: 'grid',
    gridTemplateColumns: {default: '32px minmax(0, 1fr) auto', [PHONE]: '32px minmax(0, 1fr)'},
    columnGap: 12,
    alignItems: 'start',
    paddingBlock: 12,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  quoteText: {margin: 0, fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},
  quoteSide: {gridColumn: {default: 'auto', [PHONE]: '2'}, marginInlineStart: {default: 0, [PHONE]: -10}},
  letters: {display: 'grid', gap: 16, marginBlockStart: 14},
  letter: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},
  letterName: {fontSize: 15, lineHeight: '22px', fontWeight: 600},

  // ---- curve ----
  side: {paddingInline: 22, paddingBlock: 24},
  sideInline: {marginBlockStart: 32, maxWidth: 420},
  plot: {position: 'relative', marginBlockStart: 14, height: 546},
  shape: {position: 'absolute', insetBlock: 0, insetInlineStart: 92, width: 200, height: 546, overflow: 'visible'},
  bin: {
    position: 'absolute',
    insetInlineStart: 0,
    insetInlineEnd: 0,
    display: 'grid',
    gridTemplateColumns: '92px minmax(0, 1fr)',
    alignItems: 'center',
    height: 26,
  },
  binLabel: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  binLabelOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  dots: {display: 'flex', alignItems: 'center', gap: 4, paddingInlineStart: 6},
  dot: {width: 12, height: 12, borderRadius: 6, backgroundColor: 'var(--pr-dot)'},
  face: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 24,
    paddingInline: 9,
    marginInlineStart: 2,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'inset 0 0 0 1.5px var(--color-accent)',
    color: 'var(--color-text-accent)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  faceOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  // ---- bottom bar ----
  foot: {
    flexShrink: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  footInner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    maxWidth: 800,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: 12,
  },
  footNote: {display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="32" height="32" rx="9.500" fill="var(--color-accent)" />
      <path
        d="M5.500 22.500c5 0 5.500-13 10.500-13s5.500 13 10.500 13"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.400"
        strokeLinecap="round"
      />
      <circle cx="16" cy="22" r="2.600" fill="light-dark(#FFB566, #C2620A)" />
    </svg>
  );
}

const placeOf = (level: number) => (level - 0.5) * 20;

function Scale({
  skill,
  report,
  peers,
  isLocked,
  onRate,
}: {
  skill: (typeof SKILLS)[number];
  report: Report;
  peers: [number, number];
  isLocked: boolean;
  onRate: (value: number) => void;
}) {
  const mine = report.mine[skill.id];
  const self = report.self[skill.id] ?? 3;
  const first = report.name.split(' ')[0];
  const [low, high] = peers;
  return (
    <div {...stylex.props(s.skill)}>
      <div>
        <div id={\`skill-\${skill.id}\`} {...stylex.props(s.skillName)}>
          {skill.name}
        </div>
        <span {...stylex.props(s.sub)}>{skill.detail}</span>
      </div>
      <div {...stylex.props(s.scale)}>
        <span aria-hidden="true" {...stylex.props(s.rail)} />
        <span
          aria-hidden="true"
          style={{
            insetInlineStart: \`calc(\${placeOf(low)}% - 20px)\`,
            width: \`calc(\${(high - low) * 20}% + 40px)\`,
          }}
          {...stylex.props(s.band)}
        />
        <div role="radiogroup" aria-labelledby={\`skill-\${skill.id}\`} {...stylex.props(s.picks)}>
          {LEVELS.map((level, index) => (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={mine === index + 1}
              aria-label={\`\${level}\${self === index + 1 ? \`, \${first}’s own rating\` : ''}\`}
              disabled={isLocked}
              onClick={() => onRate(index + 1)}
              {...stylex.props(s.pick)}>
              <span {...stylex.props(s.tick)} />
            </button>
          ))}
        </div>
        <span aria-hidden="true" style={{insetInlineStart: \`\${placeOf(self)}%\`}} {...stylex.props(s.self)} />
        {mine && (
          <span aria-hidden="true" style={{insetInlineStart: \`\${placeOf(mine)}%\`}} {...stylex.props(s.mine)} />
        )}
      </div>
    </div>
  );
}

/** Everyone in Engineering, best at the top, over the spread the company expects. */
function Curve({reports, selectedId, onPick}: {reports: Report[]; selectedId: string; onPick: (id: string) => void}) {
  const rowHeight = 26;
  const unit = 16;
  const steps = 84;
  let edge = 'M0 0';
  for (let i = 0; i <= steps; i++) {
    const score = 5.1 - (i / steps) * 4.2;
    edge += \`L\${(expected(score) * unit + 6).toFixed(1)} \${((i / steps) * rowHeight * 21).toFixed(1)}\`;
  }
  edge += \`L0 \${rowHeight * 21}Z\`;
  const selected = reports.find(report => report.id === selectedId);
  const mark = selected ? average(selected.mine) : null;
  const markLevel = mark === null ? -1 : levelOf(mark);
  return (
    <div {...stylex.props(s.plot)}>
      <svg aria-hidden="true" viewBox={\`0 0 200 \${rowHeight * 21}\`} {...stylex.props(s.shape)}>
        <path d={edge} fill="var(--color-accent-muted)" />
        <path d={\`M0 0V\${rowHeight * 21}\`} stroke="var(--color-border-emphasized)" />
      </svg>
      {BINS.map((bin, index) => {
        const score = Number(bin);
        const here = reports.filter(report => average(report.mine) === score);
        const level = LEVELS.length - 1 - index / 5;
        const isLabel = index % 5 === 0;
        return (
          <div key={bin} style={{insetBlockStart: index * rowHeight}} {...stylex.props(s.bin)}>
            <span {...stylex.props(s.binLabel, isLabel && level === markLevel && s.binLabelOn)}>
              {isLabel ? LEVELS[level] : ''}
            </span>
            <span {...stylex.props(s.dots)}>
              {Array.from({length: OTHERS[bin] ?? 0}, (_, dot) => (
                <span key={dot} {...stylex.props(s.dot)} />
              ))}
              {here.map(report => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => onPick(report.id)}
                  aria-label={\`\${report.name}, \${bin}\`}
                  style={{borderWidth: 0, fontFamily: 'inherit', cursor: 'pointer'}}
                  {...stylex.props(s.face, report.id === selectedId && s.faceOn)}>
                  {here.length > 2 ? report.name[0] : report.name.split(' ')[0]}
                </button>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ============= PAGE =============

export default function HrPerformanceReview() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const hasCurvePanel = useMediaQuery('(min-width: 1200px)');
  const [reports, setReports] = useState(REPORTS);
  const [selectedId, setSelectedId] = useState('ben');

  const report = reports.find(item => item.id === selectedId) ?? reports[0];
  const first = report.name.split(' ')[0];
  const done = reports.filter(item => item.isSubmitted).length;
  const score = average(report.mine);
  const missing = SKILLS.filter(skill => !report.mine[skill.id]);

  const update = (patch: Partial<Report>) =>
    setReports(list => list.map(item => (item.id === report.id ? {...item, ...patch} : item)));

  let hint = 'Everything is filled in';
  if (missing.length > 1) hint = \`\${missing.length} skills left to rate\`;
  else if (missing.length === 1) hint = \`\${missing[0].name} left to rate\`;
  else if (report.well.trim() === '') hint = 'Write what went well';
  else if (report.next.trim() === '') hint = 'Write what to work on next';
  const isReady = missing.length === 0 && report.well.trim() !== '' && report.next.trim() !== '';

  // Skills where the report and the manager see things differently.
  const gaps = SKILLS.filter(skill => {
    const mine = report.mine[skill.id];
    return mine !== undefined && Math.abs((report.self[skill.id] ?? mine) - mine) >= 1;
  });

  const status = (item: Report) => {
    const value = average(item.mine);
    if (item.isSubmitted && value !== null) return \`\${LEVELS[levelOf(value)]}, submitted\`;
    if (value !== null) return \`\${LEVELS[levelOf(value)]}, not submitted\`;
    const count = ratedCount(item.mine);
    return count === 0 ? 'Not started' : \`\${count} of 5 rated\`;
  };

  // Calibration numbers.
  const placed = reports.flatMap(item => {
    const value = average(item.mine);
    return value === null ? [] : [value];
  });
  const teamMean = placed.length > 0 ? placed.reduce((sum, value) => sum + value, 0) / placed.length : 0;
  const allMean =
    (OTHERS_SUM + placed.reduce((sum, value) => sum + value, 0)) / (OTHERS_COUNT + placed.length);
  const waiting = reports.filter(item => average(item.mine) === null).map(item => item.name.split(' ')[0]);

  const curve = (
    <>
      <h2 {...stylex.props(s.sectionTitle)}>Across Engineering</h2>
      <p aria-live="polite" {...stylex.props(s.lead)}>
        Your team averages {teamMean.toFixed(1)}. Everyone averages {allMean.toFixed(1)}. Calibration is
        Friday, July 10.
      </p>
      <Curve reports={reports} selectedId={selectedId} onPick={setSelectedId} />
      {waiting.length > 0 && (
        <p style={{margin: 0, marginBlockStart: 12}} {...stylex.props(s.sub)}>
          Not placed yet: {waiting.join(', ')}
        </p>
      )}
    </>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Mid-year reviews
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {done === reports.length ? 'All six submitted' : \`\${done} of \${reports.length} submitted\${isPhone ? '' : ', due Wednesday'}\`}
                </span>
              </div>
              <div aria-hidden="true" {...stylex.props(s.pips)}>
                {reports.map((item, index) => (
                  <span key={item.id} {...stylex.props(s.pip, index < done && s.pipOn)} />
                ))}
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={256} padding={0} role="navigation" label="Your reports">
              <ul {...stylex.props(s.rows)}>
                {reports.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={item.id === selectedId ? 'true' : undefined}
                      onClick={() => setSelectedId(item.id)}
                      {...stylex.props(s.row, item.id === selectedId && s.rowOn)}>
                      <Avatar name={item.name} size={36} />
                      <span style={{minWidth: 0}}>
                        <span {...stylex.props(s.rowName)}>{item.name}</span>
                        <span {...stylex.props(s.sub)}>{status(item)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </LayoutPanel>
          )
        }
        end={
          hasCurvePanel ? (
            <LayoutPanel hasDivider width={340} padding={0} role="complementary" label="Across Engineering">
              <div {...stylex.props(s.side)}>{curve}</div>
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label={report.name} isScrollable={false}>
            <div {...stylex.props(s.main)}>
              <div key={report.id} {...stylex.props(s.scroll)}>
                <div {...stylex.props(s.column)}>
                  {isPhone && (
                    <div style={{marginBlockEnd: 16}}>
                      <Selector
                        label="Report"
                        isLabelHidden
                        width="100%"
                        value={selectedId}
                        options={reports.map(item => ({value: item.id, label: \`\${item.name}, \${status(item).toLowerCase()}\`}))}
                        onChange={setSelectedId}
                      />
                    </div>
                  )}
                  <div {...stylex.props(s.titleRow)}>
                    <div>
                      <h2 {...stylex.props(s.title)}>{report.name}</h2>
                      <p {...stylex.props(s.lead)}>{report.job}</p>
                    </div>
                    <div aria-live="polite" {...stylex.props(s.overall)}>
                      {score !== null && (
                        <>
                          <span {...stylex.props(s.overallWord)}>{LEVELS[levelOf(score)]}</span>
                          <span {...stylex.props(s.sub)}>{score.toFixed(1)} overall</span>
                        </>
                      )}
                    </div>
                  </div>

                  <section aria-label="Ratings">
                    <div {...stylex.props(s.scaleHead)}>
                      <div {...stylex.props(s.legend)}>
                        <span {...stylex.props(s.legendItem)}>
                          <span {...stylex.props(s.legendYou)} />
                          You
                        </span>
                        <span {...stylex.props(s.legendItem)}>
                          <span {...stylex.props(s.legendSelf)} />
                          {first}
                        </span>
                        <span {...stylex.props(s.legendItem)}>
                          <span {...stylex.props(s.legendPeers)} />
                          Peers
                        </span>
                      </div>
                      <div aria-hidden="true" style={isPhone ? {marginBlockStart: 14} : undefined} {...stylex.props(s.levels)}>
                        {LEVELS.map(level => (
                          <span key={level}>{isPhone && level === 'Exceptional' ? 'Top' : level}</span>
                        ))}
                      </div>
                    </div>
                    {SKILLS.map((skill, index) => (
                      <Scale
                        key={skill.id}
                        skill={skill}
                        report={report}
                        peers={report.peers[index]}
                        isLocked={report.isSubmitted}
                        onRate={value => update({mine: {...report.mine, [skill.id]: value}})}
                      />
                    ))}
                    {gaps.length > 0 && (
                      <p style={{marginBlockStart: 8}} {...stylex.props(s.lead)}>
                        You and {first} differ on {gaps.map(skill => skill.name.toLowerCase()).join(' and ').replace(/ and (?=.* and )/g, ', ')}.
                        {report.isSubmitted ? '' : ' Say why in your feedback.'}
                      </p>
                    )}
                  </section>

                  <section {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.sectionTitle)}>Your feedback to {first}</h3>
                    {report.isSubmitted ? (
                      <div {...stylex.props(s.letters)}>
                        <div>
                          <span {...stylex.props(s.letterName)}>What went well</span>
                          <p {...stylex.props(s.letter)}>{report.well}</p>
                        </div>
                        <div>
                          <span {...stylex.props(s.letterName)}>What to work on next</span>
                          <p {...stylex.props(s.letter)}>{report.next}</p>
                        </div>
                      </div>
                    ) : (
                      <div {...stylex.props(s.letters)}>
                        <TextArea
                          label="What went well"
                          rows={3}
                          width="100%"
                          value={report.well}
                          placeholder={\`Name one thing \${first} did and what changed because of it\`}
                          onChange={well => update({well})}
                        />
                        <TextArea
                          label="What to work on next"
                          rows={3}
                          width="100%"
                          value={report.next}
                          placeholder={\`One thing for \${first} to try before the next review\`}
                          onChange={next => update({next})}
                        />
                      </div>
                    )}
                  </section>

                  <section {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.sectionTitle)}>What peers said</h3>
                    <ul {...stylex.props(s.quotes)}>
                      {report.quotes.map(quote => {
                        const isUsed = report.well.includes(quote.text) || report.next.includes(quote.text);
                        return (
                          <li key={quote.who} {...stylex.props(s.quote)}>
                            <Avatar name={quote.who} size={32} />
                            <div>
                              <p {...stylex.props(s.quoteText)}>{quote.text}</p>
                              <span {...stylex.props(s.sub)}>
                                {quote.who}. {quote.role}
                              </span>
                            </div>
                            {!report.isSubmitted && (
                              <div {...stylex.props(s.quoteSide)}>
                                <Button
                                  label={isUsed ? 'Added' : 'Add to feedback'}
                                  size="sm"
                                  variant="ghost"
                                  isDisabled={isUsed}
                                  onClick={() =>
                                    update({well: \`\${report.well.trim()}\${report.well.trim() ? '\\n\\n' : ''}A teammate wrote: “\${quote.text}”\`})
                                  }
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                  {!hasCurvePanel && <section {...stylex.props(s.sideInline)}>{curve}</section>}
                </div>
              </div>
              <div {...stylex.props(s.foot)}>
                <div {...stylex.props(s.footInner)}>
                  {report.isSubmitted ? (
                    <>
                      <span role="status" {...stylex.props(s.footNote, s.ok)}>
                        <Icon icon={CheckIcon} size="sm" color="inherit" />
                        Submitted. {first} sees it after calibration.
                      </span>
                      <Button label="Edit again" onClick={() => update({isSubmitted: false})} />
                    </>
                  ) : (
                    <>
                      <span aria-live="polite" {...stylex.props(s.footNote)}>
                        {hint}
                      </span>
                      <Button
                        label="Submit review"
                        variant="primary"
                        size="lg"
                        isDisabled={!isReady}
                        onClick={() => update({isSubmitted: true})}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};