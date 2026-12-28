var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Degree Audit Workbench: will this student graduate on time, and if not, why?
 *
 * Frame: LayoutHeader (mark, student, rule year) | LayoutContent: five
 * requirement rings over a term planner of courses still to place and four
 * terms | LayoutPanel end 316: the graduation check and what to do with it.
 *
 * One function, audit(), reads the plan and the rule year and returns every
 * ring, warning and check. Move a course by dragging it, or click it and then
 * click a term. While a course is in hand, each term says whether it can go
 * there: not taught then, needs another course first, or too many credits.
 *
 * Responsive contract:
 * - >=1200px: planner in five columns with the check beside it.
 * - 760 to 1199px: what needs fixing sits under the title and the full check
 *   follows the planner; terms sit two across.
 * - <760px: rings two across, terms one after another. A course in hand brings
 *   up a bar with the four terms, so nobody has to scroll to one.
 *
 * Container policy: terms are columns on a quiet ground; courses are the cards.
 *
 * Color policy: navy for actions; each requirement keeps one color on its ring
 * and on its courses' edge glyph, and every ring is labeled.
 *
 * Fixture policy: invented student, college and courses.
 */

import {useState, type CSSProperties, type DragEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, CircleAlertIcon, XIcon} from 'lucide-react';

// ============= CATALOG =============

type Area = 'bio' | 'chem' | 'math' | 'general' | 'elective';
type Season = 'fall' | 'spring';
type RuleYear = '2023' | '2025';

const AREAS: {id: Area; name: string; done: number}[] = [
  {id: 'bio', name: 'Core biology', done: 12},
  {id: 'chem', name: 'Chemistry, physics', done: 12},
  {id: 'math', name: 'Math', done: 8},
  {id: 'general', name: 'General education', done: 21},
  {id: 'elective', name: 'Electives', done: 5},
];

/** Credits each area needs. A student may graduate under either year's rules. */
const RULES: Record<RuleYear, Record<Area, number>> = {
  '2023': {bio: 36, chem: 24, math: 12, general: 30, elective: 18},
  '2025': {bio: 36, chem: 20, math: 16, general: 30, elective: 18},
};

interface Course {
  id: string;
  name: string;
  credits: number;
  area: Area;
  taught: Season | 'both';
  needs?: string;
}

const COURSES: Course[] = [
  {id: 'BIO 310', name: 'Genetics', credits: 4, area: 'bio', taught: 'both'},
  {
    id: 'BIO 320',
    name: 'Cell biology',
    credits: 4,
    area: 'bio',
    taught: 'spring',
    needs: 'BIO 310',
  },
  {id: 'BIO 340', name: 'Ecology', credits: 4, area: 'bio', taught: 'fall'},
  {
    id: 'BIO 415',
    name: 'Molecular biology',
    credits: 4,
    area: 'bio',
    taught: 'fall',
    needs: 'BIO 320',
  },
  {id: 'BIO 430', name: 'Evolution', credits: 4, area: 'bio', taught: 'both', needs: 'BIO 310'},
  {
    id: 'BIO 490',
    name: 'Senior project',
    credits: 4,
    area: 'bio',
    taught: 'spring',
    needs: 'BIO 415',
  },
  {id: 'CHEM 235', name: 'Organic chemistry I', credits: 4, area: 'chem', taught: 'fall'},
  {
    id: 'CHEM 236',
    name: 'Organic chemistry II',
    credits: 4,
    area: 'chem',
    taught: 'spring',
    needs: 'CHEM 235',
  },
  {id: 'PHYS 202', name: 'Physics II', credits: 4, area: 'chem', taught: 'both'},
  {id: 'STAT 301', name: 'Statistics', credits: 4, area: 'math', taught: 'both'},
  {id: 'MATH 240', name: 'Linear algebra', credits: 4, area: 'math', taught: 'both'},
  {id: 'HIST 214', name: 'Cities and disease', credits: 3, area: 'general', taught: 'fall'},
  {id: 'PHIL 220', name: 'Medical ethics', credits: 3, area: 'general', taught: 'both'},
  {id: 'GLBL 130', name: 'Global health', credits: 3, area: 'general', taught: 'both'},
  {id: 'CS 120', name: 'Programming', credits: 4, area: 'elective', taught: 'both'},
  {id: 'NUTR 210', name: 'Nutrition', credits: 3, area: 'elective', taught: 'both'},
  {id: 'ENT 330', name: 'Insects', credits: 3, area: 'elective', taught: 'spring'},
  {id: 'SPAN 201', name: 'Spanish III', credits: 3, area: 'elective', taught: 'both'},
];

const TERMS: {name: string; season: Season}[] = [
  {name: 'Fall 2026', season: 'fall'},
  {name: 'Spring 2027', season: 'spring'},
  {name: 'Fall 2027', season: 'fall'},
  {name: 'Spring 2028', season: 'spring'},
];

const MOST = 18;
const ADVANCED_NEEDED = 30;
const ADVANCED_DONE = 3;

/** Course to term number. A course that is missing has no place yet. */
type Plan = Record<string, number>;

const FIRST_PLAN: Plan = {
  'CHEM 235': 0,
  'BIO 310': 0,
  'HIST 214': 0,
  'CS 120': 0,
  'PHYS 202': 1,
  'BIO 320': 1,
  'STAT 301': 1,
  'PHIL 220': 1,
  'BIO 415': 2,
  'BIO 340': 2,
  'CHEM 236': 2,
  'NUTR 210': 2,
  'BIO 490': 3,
  'ENT 330': 3,
};

function creditsIn(plan: Plan, term: number): number {
  return COURSES.filter(course => plan[course.id] === term).reduce(
    (sum, course) => sum + course.credits,
    0,
  );
}

/** Why a course cannot be in a term, or null when it can. */
function problem(course: Course, term: number, plan: Plan): string | null {
  if (course.taught !== 'both' && course.taught !== TERMS[term].season)
    return \`Only taught in \${course.taught}\`;
  if (course.needs && !(plan[course.needs] < term)) return \`Take \${course.needs} first\`;
  return null;
}

/** What a term says to a course held over it. */
function verdict(course: Course, term: number, plan: Plan): string | null {
  const after = creditsIn(plan, term) + course.credits;
  return problem(course, term, plan) ?? (after > MOST ? \`Makes \${after} credits\` : null);
}

interface Ring {
  id: Area;
  name: string;
  need: number;
  done: number;
  planned: number;
}

interface Check {
  name: string;
  note: string;
  isGood: boolean;
}

interface Audit {
  rings: Ring[];
  checks: Check[];
  problems: Record<string, string>;
}

function list(words: string[]): string {
  return words.length < 2
    ? words.join('')
    : \`\${words.slice(0, -1).join(', ')} and \${words[words.length - 1]}\`;
}

function audit(plan: Plan, year: RuleYear): Audit {
  const rules = RULES[year];
  const placed = COURSES.filter(course => plan[course.id] !== undefined);
  let spare = 0;
  const rings = AREAS.map(area => {
    const planned =
      placed
        .filter(course => course.area === area.id)
        .reduce((sum, course) => sum + course.credits, 0) + (area.id === 'elective' ? spare : 0);
    const need = rules[area.id];
    // Credits past what an area needs count as electives.
    if (area.id !== 'elective') spare += Math.max(0, area.done + planned - need);
    return {
      id: area.id,
      name: area.name,
      need,
      done: area.done,
      planned: area.id === 'elective' ? planned : Math.min(planned, need - area.done),
    };
  });

  const problems: Record<string, string> = {};
  for (const course of placed) {
    const why = problem(course, plan[course.id], plan);
    if (why) problems[course.id] = why;
  }
  const outOfOrder = Object.keys(problems).filter(id => problems[id].startsWith('Take'));
  const wrongTerm = Object.keys(problems).filter(id => problems[id].startsWith('Only'));
  const heavy = TERMS.filter((_, i) => creditsIn(plan, i) > MOST).map(term => term.name);
  const total =
    AREAS.reduce((sum, area) => sum + area.done, 0) +
    placed.reduce((sum, course) => sum + course.credits, 0);
  const short = rings.filter(ring => ring.done + ring.planned < ring.need);
  const advanced =
    ADVANCED_DONE +
    placed
      .filter(course => Number(course.id.split(' ')[1]) >= 300)
      .reduce((sum, course) => sum + course.credits, 0);

  return {
    rings,
    problems,
    checks: [
      {
        name: '120 credits',
        note: total >= 120 ? \`\${total} with this plan\` : \`\${total} so far, \${120 - total} short\`,
        isGood: total >= 120,
      },
      {
        name: 'Every requirement filled',
        note:
          short.length === 0
            ? 'All five rings close'
            : \`Short in \${list(short.map(ring => ring.name.toLowerCase().split(',')[0]))}\`,
        isGood: short.length === 0,
      },
      {
        name: 'Courses in the right order',
        note: outOfOrder.length === 0 ? 'Nothing taken too early' : \`\${list(outOfOrder)} too early\`,
        isGood: outOfOrder.length === 0,
      },
      {
        name: 'Taught when planned',
        note:
          wrongTerm.length === 0 ? 'All offered that term' : \`\${list(wrongTerm)} in the wrong term\`,
        isGood: wrongTerm.length === 0,
      },
      {
        name: 'No more than 18 credits a term',
        note:
          heavy.length === 0
            ? \`Heaviest is \${Math.max(...TERMS.map((_, i) => creditsIn(plan, i)))}\`
            : \`\${list(heavy)} is over\`,
        isGood: heavy.length === 0,
      },
      {
        name: '30 advanced credits',
        note:
          advanced >= ADVANCED_NEEDED
            ? \`\${advanced} at 300 level or higher\`
            : \`\${advanced}, needs \${ADVANCED_NEEDED - advanced} more\`,
        isGood: advanced >= ADVANCED_NEEDED,
      },
      {name: 'Grades', note: '3.42 average, needs 2.0', isGood: true},
    ],
  };
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#2C3F8C, #A3B4FA)',
  '--color-text-accent': 'light-dark(#2C3F8C, #A3B4FA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #101A45)',
  '--color-accent-muted': 'light-dark(#EBEEFA, #20263F)',
  '--color-background-body': 'light-dark(#FFFFFF, #131418)',
  '--color-background-surface': 'light-dark(#FFFFFF, #131418)',
  '--color-text-secondary': 'light-dark(#5D616B, #A6AAB5)',
  '--deg-ground': 'light-dark(#F3F4F7, #1B1D23)',
  '--deg-card': 'light-dark(#FFFFFF, #272A32)',
  '--deg-card-edge': 'light-dark(rgba(24, 30, 60, 0.12), rgba(255, 255, 255, 0.09))',
  '--deg-track': 'light-dark(#E6E8EE, #2B2E37)',
  '--deg-good': 'light-dark(#28794C, #78CC99)',
  '--deg-bad': 'light-dark(#A64B00, #F2B06C)',
  '--deg-bio': 'light-dark(#2B8A57, #66CB92)',
  '--deg-chem': 'light-dark(#2B72C4, #7DB4F5)',
  '--deg-math': 'light-dark(#8A45B0, #CD98EC)',
  '--deg-general': 'light-dark(#C27A0E, #EDB653)',
  '--deg-elective': 'light-dark(#C04468, #F592AE)',
} as CSSProperties;

const INKS: Record<Area, string> = {
  bio: 'var(--deg-bio)',
  chem: 'var(--deg-chem)',
  math: 'var(--deg-math)',
  general: 'var(--deg-general)',
  elective: 'var(--deg-elective)',
};

const NO_END = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 759px)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 10,
    minHeight: 36,
  },
  words: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 12,
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 0,
  },
  student: {fontSize: 16, lineHeight: '20px', fontWeight: 600},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  small: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  main: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    boxSizing: 'border-box',
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 22,
  },
  title: {fontSize: 26, lineHeight: '32px', letterSpacing: '-0.02em', textWrap: 'balance'},

  // ---- rings ----
  rings: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(5, minmax(0, 1fr))',
      [NO_END]: 'repeat(auto-fit, minmax(150px, 1fr))',
    },
    gap: 8,
    marginBlockStart: 18,
    marginInline: -10,
  },
  ring: {
    display: 'grid',
    justifyItems: 'center',
    gap: 8,
    paddingBlock: 12,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  ringOn: {backgroundColor: 'var(--color-accent-muted)'},
  ringName: {display: 'block', fontWeight: 600},
  arc: {
    transitionProperty: 'stroke-dasharray',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },

  // ---- planner ----
  planner: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(5, minmax(0, 1fr))',
      [NO_END]: 'repeat(2, minmax(0, 1fr))',
      [PHONE]: 'minmax(0, 1fr)',
    },
    gap: 10,
    flexGrow: 1,
    marginBlockStart: 14,
  },
  term: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    minWidth: 0,
    padding: 8,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--deg-ground)',
    outline: '2px solid transparent',
    outlineOffset: -2,
    transitionProperty: 'outline-color',
    transitionDuration: '120ms',
  },
  tray: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    padding: 6.5,
  },
  trayWide: {gridColumn: {default: 'auto', [NO_END]: '1 / -1'}},
  termOver: {outlineColor: 'var(--color-accent)'},
  termHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingInline: 6,
    paddingBlockStart: 4,
    fontSize: 14,
    lineHeight: '20px',
  },
  termName: {fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap'},
  heavy: {color: 'var(--deg-bad)', fontWeight: 600},
  load: {
    height: 4,
    marginInline: 6,
    marginBlockEnd: 4,
    borderRadius: 2,
    backgroundColor: 'var(--deg-track)',
    overflow: 'hidden',
  },
  loadInk: {
    display: 'block',
    height: '100%',
    borderRadius: 2,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  loadBad: {backgroundColor: 'var(--deg-bad)'},
  loadSize: (width: string) => ({width}),
  course: {
    display: 'grid',
    gridTemplateColumns: '10px minmax(0, 1fr) auto',
    columnGap: 8,
    alignItems: 'baseline',
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {default: 'var(--deg-card-edge)', ':hover': 'var(--color-border-emphasized)'},
    borderRadius: 9,
    backgroundColor: 'var(--deg-card)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'grab',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  courseHeld: {
    borderColor: 'var(--color-accent)',
    boxShadow: 'inset 0 0 0 1px var(--color-accent), var(--shadow-med)',
  },
  courseFaded: {opacity: 0.35},
  dot: (ink: string) => ({width: 10, height: 10, borderRadius: 3, backgroundColor: ink}),
  courseName: {display: 'block', fontWeight: 600},
  courseNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  courseBad: {
    gridColumn: '2 / -1',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    marginBlockStart: 3,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    color: 'var(--deg-bad)',
  },
  put: {
    minHeight: 44,
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--color-accent)',
    borderRadius: 9,
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':hover': 'color-mix(in srgb, var(--color-accent) 22%, var(--color-background-surface))',
    },
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    fontWeight: 600,
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  putBad: {
    borderStyle: 'dashed',
    borderColor: 'var(--deg-bad)',
    backgroundColor: 'transparent',
    color: 'var(--deg-bad)',
  },

  // ---- check ----
  side: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignContent: 'start',
    gap: 16,
    paddingInline: 24,
    paddingBlock: 22,
  },
  sideTop: {marginBlockStart: 14},
  sideTitle: {fontSize: 15, lineHeight: '20px'},
  checks: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [NO_END]: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
    },
    columnGap: 24,
    rowGap: 12,
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  check: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 10,
    fontSize: 14,
    lineHeight: '20px',
  },
  checkMark: {display: 'flex', paddingBlockStart: 2},
  markInk: (ink: string) => ({color: ink}),
  below: {display: 'grid', gap: 14, marginBlockStart: 28},
  hand: {
    position: 'sticky',
    zIndex: 2,
    insetBlockEnd: 12,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: 12,
    padding: 12,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--deg-card)',
    boxShadow: 'var(--shadow-high)',
    fontSize: 14,
    lineHeight: '20px',
  },
  handWord: {width: {default: 'auto', [PHONE]: '100%'}, fontWeight: 600},
  act: {display: 'grid', gap: 8, marginBlockStart: 4, maxWidth: 360},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M14 22V12.500M14 17c-4.500 0-7-2.200-7-6 4 0 7 2 7 6Zm0-3c0-4 2.500-6.500 7-6.500 0 4.500-2.500 6.500-7 6.500Z"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.900"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Solid is finished, pale is planned, gray is still open. */
function RequirementRing({ring}: {ring: Ring}) {
  const around = 2 * Math.PI * 38;
  const share = (credits: number) => Math.min(1, credits / ring.need) * around;
  const ink = INKS[ring.id];
  const total = ring.done + ring.planned;
  return (
    <svg
      width="92"
      height="92"
      viewBox="0 0 92 92"
      aria-hidden="true"
      style={{fontFamily: 'inherit'}}>
      <g transform="rotate(-90 46 46)" fill="none" strokeWidth="10">
        <circle cx="46" cy="46" r="38" stroke="var(--deg-track)" />
        <circle
          cx="46"
          cy="46"
          r="38"
          stroke={ink}
          strokeOpacity="0.38"
          strokeDasharray={\`\${share(total)} \${around}\`}
          {...stylex.props(s.arc)}
        />
        <circle
          cx="46"
          cy="46"
          r="38"
          stroke={ink}
          strokeDasharray={\`\${share(ring.done)} \${around}\`}
        />
      </g>
      <text
        x="46"
        y="50"
        textAnchor="middle"
        fontSize="20"
        fontWeight="600"
        fill="var(--color-text-primary)">
        {total}
      </text>
      <text x="46" y="64" textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">
        of {ring.need}
      </text>
    </svg>
  );
}

// ============= PAGE =============

export default function DegreeAuditWorkbench() {
  const hasEnd = useMediaQuery('(min-width: 1200px)', true);
  const [plan, setPlan] = useState(FIRST_PLAN);
  const [year, setYear] = useState<RuleYear>('2023');
  const [area, setArea] = useState<Area | null>(null);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [isSent, setIsSent] = useState(false);

  const result = audit(plan, year);
  const open = result.checks.filter(check => !check.isGood);
  const held = COURSES.find(course => course.id === heldId) ?? null;
  const loose = COURSES.filter(course => plan[course.id] === undefined);

  /** Term -1 is the tray. */
  const move = (id: string, term: number) => {
    setPlan(now => {
      const next = {...now};
      if (term < 0) delete next[id];
      else next[id] = term;
      return next;
    });
    setHeldId(null);
    setOver(null);
    setIsSent(false);
  };

  const dropOn = (term: number) => ({
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      if (over !== term) setOver(term);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain') || heldId;
      if (id) move(id, term);
    },
  });

  const card = (course: Course) => {
    const isHeld = course.id === heldId;
    const why = result.problems[course.id];
    return (
      <button
        key={course.id}
        type="button"
        draggable
        aria-pressed={isHeld}
        aria-label={\`\${course.id} \${course.name}, \${course.credits} credits\${why ? \`. \${why}\` : ''}\`}
        onDragStart={event => {
          event.dataTransfer.setData('text/plain', course.id);
          event.dataTransfer.effectAllowed = 'move';
          // Let the browser take its picture of the card before the page changes.
          setTimeout(() => setHeldId(course.id), 0);
        }}
        onDragEnd={() => {
          setHeldId(null);
          setOver(null);
        }}
        onClick={() => setHeldId(isHeld ? null : course.id)}
        {...stylex.props(
          s.course,
          isHeld && s.courseHeld,
          area !== null && course.area !== area && s.courseFaded,
        )}>
        <span {...stylex.props(s.dot(INKS[course.area]))} />
        <span>
          <span {...stylex.props(s.courseName)}>{course.name}</span>
          <span {...stylex.props(s.courseNote)}>{course.id}</span>
        </span>
        <span {...stylex.props(s.small)}>{course.credits} cr</span>
        {why && (
          <span {...stylex.props(s.courseBad)}>
            <Icon icon={CircleAlertIcon} size="xsm" color="inherit" />
            {why}
          </span>
        )}
      </button>
    );
  };

  const listChecks = (checks: Check[]) => (
    <div>
      <ul {...stylex.props(s.checks)}>
        {checks.map(one => (
          <li key={one.name} {...stylex.props(s.check)}>
            <span
              {...stylex.props(
                s.checkMark,
                s.markInk(one.isGood ? 'var(--deg-good)' : 'var(--deg-bad)'),
              )}>
              <Icon icon={one.isGood ? CheckIcon : XIcon} size="sm" color="inherit" />
            </span>
            <span>
              {one.name}
              <span {...stylex.props(s.small)} style={{display: 'block'}}>
                {one.note}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  const act = (
    <div {...stylex.props(s.act)}>
      <Button
        label={isSent ? 'Sent to A. Whitfield' : 'Send plan to advisor'}
        variant="primary"
        size="lg"
        width="100%"
        isDisabled={open.length > 0 || isSent}
        icon={isSent ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
        onClick={() => setIsSent(true)}
      />
      <Button
        label="Start over"
        variant="ghost"
        width="100%"
        onClick={() => {
          setPlan(FIRST_PLAN);
          setHeldId(null);
          setIsSent(false);
        }}
      />
    </div>
  );

  return (
    <div
      {...stylex.props(s.page)}
      style={PALETTE}
      onKeyDown={event => {
        if (event.key === 'Escape') setHeldId(null);
      }}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.words)}>
                <span {...stylex.props(s.student)}>Priya Raghunathan</span>
                <span {...stylex.props(s.note)}>B.S. Biology, 58 credits done</span>
              </div>
              <SegmentedControl
                label="Which year’s rules"
                value={year}
                onChange={value => {
                  setYear(value as RuleYear);
                  setIsSent(false);
                }}>
                <SegmentedControlItem value="2023" label="2023 rules" />
                <SegmentedControlItem value="2025" label="2025 rules" />
              </SegmentedControl>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Plan">
            <div {...stylex.props(s.main)}>
              <div role="status">
                <Heading level={1} xstyle={s.title}>
                  {open.length === 0
                    ? 'On track for May 2028'
                    : \`\${open.length} \${open.length === 1 ? 'thing' : 'things'} to fix before May 2028\`}
                </Heading>
              </div>
              {!hasEnd && <div {...stylex.props(s.sideTop)}>{listChecks(open)}</div>}

              <div {...stylex.props(s.rings)}>
                {result.rings.map(ring => {
                  const left = ring.need - ring.done - ring.planned;
                  return (
                    <button
                      key={ring.id}
                      type="button"
                      aria-pressed={area === ring.id}
                      onClick={() => setArea(area === ring.id ? null : ring.id)}
                      {...stylex.props(s.ring, area === ring.id && s.ringOn)}>
                      <RequirementRing ring={ring} />
                      <span>
                        <span {...stylex.props(s.ringName)}>{ring.name}</span>
                        <span {...stylex.props(s.small, left > 0 && s.heavy)}>
                          {left > 0
                            ? \`\${left} more to place\`
                            : \`\${ring.done} done, \${ring.planned} planned\`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div {...stylex.props(s.planner)}>
                <section
                  aria-label="Still to place"
                  {...dropOn(-1)}
                  {...stylex.props(s.term, s.tray, s.trayWide, over === -1 && s.termOver)}>
                  <div {...stylex.props(s.termHead)}>
                    <Heading level={2} xstyle={s.termName}>
                      Still to place
                    </Heading>
                  </div>
                  <p {...stylex.props(s.small)} style={{paddingInline: 6, marginBlockEnd: 2}}>
                    {held
                      ? \`\${held.name} in hand\`
                      : loose.length === 0
                        ? 'Every course has a term'
                        : 'Drag, or click then pick a term'}
                  </p>
                  {held && plan[held.id] !== undefined && (
                    <button
                      type="button"
                      onClick={() => move(held.id, -1)}
                      {...stylex.props(s.put)}>
                      Take it off the plan
                    </button>
                  )}
                  {loose.map(card)}
                </section>
                {TERMS.map((term, i) => {
                  const credits = creditsIn(plan, i);
                  const isHeavy = credits > MOST;
                  const isHere = held !== null && plan[held.id] === i;
                  const why = held && !isHere ? verdict(held, i, plan) : null;
                  return (
                    <section
                      key={term.name}
                      aria-label={term.name}
                      {...dropOn(i)}
                      {...stylex.props(s.term, over === i && s.termOver)}>
                      <div {...stylex.props(s.termHead)}>
                        <Heading level={2} xstyle={s.termName}>
                          {term.name}
                        </Heading>
                        <span {...stylex.props(s.small, isHeavy && s.heavy)}>{credits} cr</span>
                      </div>
                      <div {...stylex.props(s.load)}>
                        <span
                          {...stylex.props(
                            s.loadInk,
                            isHeavy && s.loadBad,
                            s.loadSize(\`\${Math.min(100, (credits / MOST) * 100)}%\`),
                          )}
                        />
                      </div>
                      {held && !isHere && (
                        <button
                          type="button"
                          aria-label={\`Put \${held.name} in \${term.name}\${why ? \`. \${why}\` : ''}\`}
                          onClick={() => move(held.id, i)}
                          {...stylex.props(s.put, why ? s.putBad : null)}>
                          {why ?? 'Put it here'}
                        </button>
                      )}
                      {COURSES.filter(course => plan[course.id] === i).map(card)}
                    </section>
                  );
                })}
              </div>
              {!hasEnd && (
                <section {...stylex.props(s.below)}>
                  <Heading level={2} xstyle={s.sideTitle}>
                    To graduate
                  </Heading>
                  {listChecks(result.checks)}
                  {act}
                </section>
              )}
              {!hasEnd && held && (
                <div role="group" aria-label={\`Move \${held.name}\`} {...stylex.props(s.hand)}>
                  <span {...stylex.props(s.handWord)}>Move {held.name} to</span>
                  {TERMS.map((term, i) => (
                    <Button
                      key={term.name}
                      label={term.name}
                      size="sm"
                      isDisabled={plan[held.id] === i}
                      variant={verdict(held, i, plan) === null ? 'primary' : 'secondary'}
                      onClick={() => move(held.id, i)}
                    />
                  ))}
                </div>
              )}
            </div>
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={316} padding={0} label="Graduation check">
              <div {...stylex.props(s.side)}>
                <Heading level={2} xstyle={s.sideTitle}>
                  To graduate
                </Heading>
                {listChecks(result.checks)}
                {act}
              </div>
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};