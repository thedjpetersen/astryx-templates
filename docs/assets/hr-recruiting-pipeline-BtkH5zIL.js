var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Recruiting Pipeline — everyone in the running for one job, and how many
 * people make it from each stage to the next. Shown for Kestrel Labs.
 *
 * Frame: LayoutHeader (mark, the job, search, add) | LayoutContent: a funnel
 * whose five segments are the column headers, with the people in each stage
 * below | Drawer end 480: one candidate, what interviewers thought, and a week
 * to book the next interview in.
 *
 * The funnel and the columns are the same thing. Move someone and the shape,
 * the counts, and the pass rates all change. Booking a time only offers hours
 * when every chosen interviewer is free.
 *
 * Responsive contract:
 * - >=1000px: five equal columns under the funnel.
 * - 760 to 999px: columns keep 220px and the board scrolls sideways.
 * - <760px: funnel segments become tabs and one stage shows at a time.
 *
 * Container policy: candidates are the only cards. Columns have no boxes.
 *
 * Fixture policy: a fixed Friday, July 3, 2026, and twenty candidates. No
 * clocks or randomness.
 */

import {useState, type CSSProperties, type DragEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, PlusIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= STAGES =============

const STAGES = ['Applied', 'Phone call', 'Interview', 'Offer', 'Hired'];
const LAST = STAGES.length - 1;
/** People who left earlier, by the stage they reached. */
const LEFT_BEFORE = [15, 6, 2, 0, 0];
const STUCK = 8;

// ============= PEOPLE =============

type Verdict = 'strong' | 'yes' | 'unsure' | 'no';
const VERDICT: Record<Verdict, string> = {
  strong: 'Strong yes',
  yes: 'Yes',
  unsure: 'Not sure',
  no: 'No',
};
interface Note {
  who: string;
  verdict: Verdict;
  text: string;
}
interface Candidate {
  id: string;
  name: string;
  job: string;
  from: string;
  stage: number;
  days: number;
  next: string;
  notes: Note[];
}

const person = (
  name: string,
  job: string,
  from: string,
  stage: number,
  days: number,
  next: string,
  notes: Note[] = [],
): Candidate => ({id: name.toLowerCase().replace(/\\W+/g, '-'), name, job, from, stage, days, next, notes});

const CANDIDATES: Candidate[] = [
  person('Hana Yoshida', 'Platform engineer at Marlin', 'Referred by Priya', 0, 1, 'Read application'),
  person('Samuel Adeyemi', 'Infrastructure lead at Coastline', 'Careers page', 0, 2, 'Read application'),
  person('Nadia Osei', 'Senior engineer at Fernbrook', 'We reached out', 0, 2, 'Read application'),
  person('Felix Braun', 'Backend engineer at Lumen Labs', 'Careers page', 0, 4, 'Read application'),
  person('Tessa Nguyen', 'Site reliability at Northgate', 'Referred by Sofia', 0, 5, 'Set up a call'),
  person('Diego Salazar', 'Platform engineer at Skylark', 'We reached out', 0, 6, 'Read application'),
  person('Lucia Moretti', 'Cloud engineer at Halbrook', 'Careers page', 0, 8, 'Read application'),
  person('Callum Reid', 'Senior engineer at Tidewater', 'We reached out', 0, 11, 'Read application'),
  person('Yara Mansour', 'Systems engineer at Orchard', 'Careers page', 0, 12, 'Read application'),
  person('Imani Brooks', 'Platform engineer at Bright & Co', 'Referred by Marcus', 1, 3, 'Call Monday, 9:30 AM'),
  person('Lars Eriksen', 'Infrastructure engineer at Fjord', 'We reached out', 1, 4, 'Call Tuesday, 4:00 PM'),
  person('Zofia Nowak', 'Senior engineer at Lumen Labs', 'Careers page', 1, 5, 'Decide after call', [
    {who: 'Dana Whitfield', verdict: 'yes', text: 'Clear about what she wants next. Has run on-call for a team of nine.'},
  ]),
  person('Priyanka Menon', 'Backend lead at Coastline', 'We reached out', 1, 6, 'Decide after call', [
    {who: 'Dana Whitfield', verdict: 'unsure', text: 'Strong background, but she would rather manage than build.'},
  ]),
  person('Tomás Herrera', 'Platform engineer at Atlas', 'Careers page', 1, 10, 'Call him back'),
  person('Maya Okafor', 'Staff engineer at Marlin', 'Referred by Priya', 2, 4, 'One interview left', [
    {who: 'Priya Raman', verdict: 'strong', text: 'Walked through a real outage and what she changed afterwards. Best answer this year.'},
    {who: 'Tom Okonkwo', verdict: 'yes', text: 'Solid design for the queue problem. Asked good questions before starting.'},
    {who: 'Sofia Ortiz', verdict: 'yes', text: 'Explains hard things simply. I would enjoy working with her.'},
  ]),
  person('Jonah Pike', 'Senior engineer at Northgate', 'We reached out', 2, 5, 'Two interviews left', [
    {who: 'Tom Okonkwo', verdict: 'yes', text: 'Quick and careful. Found the race condition without a hint.'},
    {who: 'Priya Raman', verdict: 'unsure', text: 'Good on systems, thin on how he works with other teams.'},
  ]),
  person('Rin Takeda', 'Infrastructure engineer at Harbor', 'Careers page', 2, 7, 'Schedule interviews'),
  person('Elena Petrova', 'Senior engineer at Fernbrook', 'Referred by Tom', 2, 9, 'Decide', [
    {who: 'Tom Okonkwo', verdict: 'yes', text: 'Deep on storage. A little slow to start.'},
    {who: 'Sofia Ortiz', verdict: 'no', text: 'Talked over two of my questions.'},
    {who: 'Marcus Webb', verdict: 'unsure', text: 'Strong skills. I would want a second look at teamwork.'},
  ]),
  person('Kwame Mensah', 'Platform lead at Tidewater', 'Referred by Marcus', 3, 3, 'Answer due Wednesday', [
    {who: 'Marcus Webb', verdict: 'strong', text: 'He has already solved the problem we are hiring for.'},
    {who: 'Priya Raman', verdict: 'strong', text: 'Would raise the level of the whole team.'},
    {who: 'Sofia Ortiz', verdict: 'yes', text: 'Thoughtful about how design and platform work together.'},
  ]),
  person('Ava Lindqvist', 'Product engineer at Bright & Co', 'Referred by Sofia', 4, 2, 'Starts July 27', [
    {who: 'Marcus Webb', verdict: 'strong', text: 'An easy decision for everyone in the room.'},
    {who: 'Tom Okonkwo', verdict: 'yes', text: 'Careful, curious, and kind in review.'},
  ]),
];

// ============= INTERVIEWERS =============

const WEEK = ['Mon 6', 'Tue 7', 'Wed 8', 'Thu 9', 'Fri 10'];
const WEEK_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = ['9:00', '10:00', '11:00', '1:00', '2:00', '3:00', '4:00'];
const hourLabel = (hour: number) => \`\${HOURS[hour]} \${hour < 3 ? 'AM' : 'PM'}\`;

/** Each row is a day, and x marks an hour that is taken. */
const BUSY: Record<string, string[]> = {
  'Priya Raman': ['xx..x.x', '.x..xx.', 'xxx..x.', '..xx..x', '.xx.x..'],
  'Tom Okonkwo': ['.x.x...', 'x..xx..', '.xx...x', 'x.x..x.', '..xx.xx'],
  'Sofia Ortiz': ['x.xx..x', '..x..x.', '.x..xx.', '.xx.x..', 'x...xx.'],
  'Marcus Webb': ['..x.xx.', 'xx...x.', 'x..x..x', '.x..x..', '.x.x..x'],
};
const PANEL = Object.keys(BUSY);
const isFree = (who: string[], day: number, hour: number) => who.every(name => BUSY[name][day][hour] === '.');

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 759px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#9C1F52, #FFA9C6)',
  '--color-text-accent': 'light-dark(#9C1F52, #FFA9C6)',
  '--color-icon-accent': 'light-dark(#9C1F52, #FFA9C6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0A1E)',
  '--color-accent-muted': 'light-dark(rgba(156, 31, 82, 0.09), rgba(255, 169, 198, 0.15))',
  '--color-background-body': 'light-dark(#F8F5F5, #141113)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E1A1C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1E1A1C)',
  '--color-text-secondary': 'light-dark(#675C61, #B1A6AB)',
  '--color-border': 'light-dark(#E8E1E3, #372F33)',
  '--color-border-emphasized': 'light-dark(#D2C7CB, #52474C)',
  '--color-neutral': 'light-dark(rgba(90, 40, 60, 0.07), rgba(255, 230, 238, 0.11))',
  '--color-overlay-hover': 'light-dark(rgba(90, 40, 60, 0.045), rgba(255, 255, 255, 0.055))',
  '--color-track': 'light-dark(#DDD3D6, #463C41)',
  '--rp-1': 'light-dark(#F3D3DE, #43202E)',
  '--rp-2': 'light-dark(#E9B2C6, #64293F)',
  '--rp-3': 'light-dark(#D67F9F, #8C3A57)',
  '--rp-4': 'light-dark(#BC4A74, #C96588)',
  '--rp-5': 'light-dark(#9C1F52, #FFA9C6)',
  '--rp-ink-dark': 'light-dark(#4B0F28, #FFE3EC)',
  '--rp-ink-light': 'light-dark(#FFFFFF, #3A0A1E)',
  '--rp-ink-4': 'light-dark(#FFFFFF, #210612)',
  '--rp-stuck': 'light-dark(#8F4A00, #F5BC74)',
  '--rp-yes': 'light-dark(#1D6B45, #86D7AC)',
  '--rp-yes-wash': 'light-dark(#DDF0E5, #1B3528)',
  '--rp-unsure-wash': 'light-dark(#F8E9CF, #3B2D17)',
  '--rp-no': 'light-dark(#A8321F, #FFAA98)',
  '--rp-no-wash': 'light-dark(#FAE1DB, #41211B)',
} as CSSProperties;

const FILLS = ['var(--rp-1)', 'var(--rp-2)', 'var(--rp-3)', 'var(--rp-4)', 'var(--rp-5)'];
const INKS = [
  'var(--rp-ink-dark)',
  'var(--rp-ink-dark)',
  'var(--rp-ink-dark)',
  'var(--rp-ink-4)',
  'var(--rp-ink-light)',
];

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
  search: {width: 220, flexShrink: 0},

  // ---- board ----
  board: {height: '100%', display: 'flex', flexDirection: 'column', overflowX: 'auto', overflowY: 'hidden'},
  inner: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
    minWidth: {default: 1132, [PHONE]: 0},
    paddingInline: {default: 16, [PHONE]: 12},
    boxSizing: 'border-box',
  },
  heads: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    columnGap: 0,
    paddingBlockStart: 16,
    flexShrink: 0,
  },
  head: {paddingInline: 10},
  headName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  funnel: {position: 'relative', height: {default: 116, [PHONE]: 84}, flexShrink: 0, marginBlockStart: 8},
  shape: {position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'},
  piece: {
    transitionProperty: 'd',
    transitionDuration: {default: '360ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  reach: {
    position: 'absolute',
    insetBlock: 0,
    width: '20%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 20,
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  passRate: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 12px)',
    height: 24,
    display: 'inline-flex',
    alignItems: 'center',
    paddingInline: {default: 9, [PHONE]: 6},
    borderRadius: 12,
    transform: 'translateX(-50%)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border)',
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    pointerEvents: 'none',
  },
  tabs: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    marginBlockStart: 6,
    flexShrink: 0,
  },
  tab: {
    display: 'grid',
    justifyItems: 'center',
    paddingBlock: 8,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  tabOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-primary)', fontWeight: 600},
  columns: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    flexGrow: 1,
    minHeight: 0,
    marginBlockStart: 10,
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'none',
    paddingInline: {default: 6, [PHONE]: 0},
    paddingBlockStart: 6,
    paddingBlockEnd: 24,
    borderRadius: 'var(--radius-container)',
    listStyle: 'none',
    margin: 0,
  },
  columnOver: {backgroundColor: 'var(--color-accent-muted)'},
  card: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    padding: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border)',
      ':hover': {default: 'var(--color-border)', [HOVER]: 'var(--color-border-emphasized)'},
    },
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  cardDrag: {opacity: 0.45},
  cardName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  cardTop: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', columnGap: 10, alignItems: 'center'},
  cardFoot: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginBlockStart: 10,
    fontSize: 14,
    lineHeight: '19px',
  },
  wait: {
    flexShrink: 0,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  stuck: {color: 'var(--rp-stuck)', fontWeight: 600},
  votes: {display: 'flex', gap: 3, marginBlockStart: 10},
  vote: {height: 6, flexGrow: 1, maxWidth: 44, borderRadius: 3},
  nobody: {
    paddingBlock: 18,
    paddingInline: 10,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },

  // ---- drawer ----
  detail: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  detailTop: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    flexShrink: 0,
    paddingInlineStart: 20,
    paddingInlineEnd: 12,
    paddingBlockStart: 20,
    paddingBlockEnd: 12,
  },
  detailName: {margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 650, letterSpacing: '-0.015em'},
  job: {display: 'block', fontSize: 15, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  detailBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin', paddingInline: 20, paddingBlockEnd: 24},
  sectionTitle: {margin: 0, fontSize: 17, lineHeight: '24px', fontWeight: 650},
  section: {marginBlockStart: 22},
  notes: {listStyle: 'none', margin: 0, marginBlockStart: 4, padding: 0},
  note: {
    display: 'grid',
    gridTemplateColumns: '32px minmax(0, 1fr)',
    columnGap: 12,
    paddingBlock: 11,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  noteTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 15, lineHeight: '22px', fontWeight: 600},
  verdict: {paddingInline: 9, borderRadius: 11, fontSize: 13, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap'},
  noteText: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  faces: {display: 'flex', flexWrap: 'wrap', gap: 6, marginBlockStart: 10},
  face: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    height: 32,
    paddingInlineStart: 4,
    paddingInlineEnd: 12,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: 'var(--color-neutral)',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  faceOn: {backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontWeight: 600, boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  faceDot: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'var(--color-background-surface)',
  },
  week: {
    display: 'grid',
    gridTemplateColumns: '48px repeat(5, minmax(0, 1fr))',
    gap: 4,
    marginBlockStart: 12,
    fontSize: 13,
    lineHeight: '18px',
  },
  weekHead: {textAlign: 'center', color: 'var(--color-text-secondary)', paddingBlockEnd: 2},
  hour: {alignSelf: 'center', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  slot: {
    height: 30,
    padding: 0,
    borderWidth: 0,
    borderRadius: 8,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'inherit',
    fontSize: 13,
    backgroundColor: 'transparent',
    backgroundImage:
      'repeating-linear-gradient(125deg, var(--color-neutral) 0 3px, transparent 3px 7px)',
  },
  slotFree: {
    backgroundImage: 'none',
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':hover': {default: 'var(--color-accent-muted)', [HOVER]: 'var(--rp-2)'},
    },
    color: 'var(--color-text-accent)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  slotOn: {
    backgroundImage: 'none',
    backgroundColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
  },
  book: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBlockStart: 12,
    minHeight: 32,
    fontSize: 15,
    lineHeight: '22px',
  },
  booked: {display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--rp-yes)'},
  foot: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 8,
    flexShrink: 0,
    paddingInline: 20,
    paddingBlock: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  form: {display: 'grid', gap: 16, paddingInline: 16, paddingBlock: 16},
  formRow: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

const VERDICT_LOOK: Record<Verdict, CSSProperties> = {
  strong: {backgroundColor: 'var(--rp-yes)', color: 'var(--color-background-surface)'},
  yes: {backgroundColor: 'var(--rp-yes-wash)', color: 'var(--rp-yes)'},
  unsure: {backgroundColor: 'var(--rp-unsure-wash)', color: 'var(--rp-stuck)'},
  no: {backgroundColor: 'var(--rp-no-wash)', color: 'var(--rp-no)'},
};
const VOTE_LOOK: Record<Verdict, CSSProperties> = {
  strong: {backgroundColor: 'var(--rp-yes)'},
  yes: {backgroundColor: 'light-dark(#6FB790, #4E9A74)'},
  unsure: {backgroundColor: 'light-dark(#E3B566, #B98A42)'},
  no: {backgroundColor: 'light-dark(#D9705C, #C9604D)'},
};

// ============= FUNNEL =============

const FUNNEL_W = 1000;
const FUNNEL_H = 116;
const SEGMENT = FUNNEL_W / STAGES.length;

/** Half the funnel’s height at a stage. A square root keeps the last stages readable. */
const halfOf = (count: number, most: number) =>
  count === 0 ? 3 : 13 + (FUNNEL_H / 2 - 13) * Math.sqrt(count / Math.max(most, 1)) - 4;

function segmentPath(index: number, reach: number[]): string {
  const most = reach[0];
  const middle = FUNNEL_H / 2;
  const here = halfOf(reach[index], most);
  const before = index === 0 ? here : halfOf(reach[index - 1], most);
  const after = index === LAST ? here : halfOf(reach[index + 1], most);
  const start = (before + here) / 2;
  const end = (here + after) / 2;
  const x0 = index * SEGMENT + (index === 0 ? 6 : 1);
  const x1 = (index + 1) * SEGMENT - (index === LAST ? 6 : 1);
  const a = x0 + SEGMENT * 0.24;
  const b = x1 - SEGMENT * 0.24;
  return [
    \`M\${x0} \${middle - start}\`,
    \`C\${x0 + 26} \${middle - (start * 0.55 + here * 0.45)} \${a - 18} \${middle - here} \${a} \${middle - here}\`,
    \`L\${b} \${middle - here}\`,
    \`C\${b + 18} \${middle - here} \${x1 - 26} \${middle - (end * 0.55 + here * 0.45)} \${x1} \${middle - end}\`,
    \`L\${x1} \${middle + end}\`,
    \`C\${x1 - 26} \${middle + (end * 0.55 + here * 0.45)} \${b + 18} \${middle + here} \${b} \${middle + here}\`,
    \`L\${a} \${middle + here}\`,
    \`C\${a - 18} \${middle + here} \${x0 + 26} \${middle + (start * 0.55 + here * 0.45)} \${x0} \${middle + start}\`,
    'Z',
  ].join('');
}

function Funnel({reach}: {reach: number[]}) {
  return (
    <div {...stylex.props(s.funnel)}>
      <svg
        viewBox={\`0 0 \${FUNNEL_W} \${FUNNEL_H}\`}
        preserveAspectRatio="none"
        role="img"
        aria-label={STAGES.map((stage, index) => \`\${reach[index]} reached \${stage.toLowerCase()}\`).join(', ')}
        {...stylex.props(s.shape)}>
        {STAGES.map((stage, index) => (
          <path
            key={stage}
            d={segmentPath(index, reach)}
            fill={FILLS[index]}
            stroke={FILLS[index]}
            strokeWidth="6"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            {...stylex.props(s.piece)}
          />
        ))}
      </svg>
      {STAGES.map((stage, index) => (
        <span
          key={stage}
          aria-hidden="true"
          style={{insetInlineStart: \`\${index * 20}%\`, color: INKS[index]}}
          {...stylex.props(s.reach)}>
          {reach[index]}
        </span>
      ))}
      {STAGES.slice(1).map((stage, index) => (
        <span
          key={stage}
          title={\`\${reach[index + 1]} of \${reach[index]} moved on to \${stage.toLowerCase()}\`}
          style={{insetInlineStart: \`\${(index + 1) * 20}%\`}}
          {...stylex.props(s.passRate)}>
          {reach[index] === 0 ? 0 : Math.round((reach[index + 1] / reach[index]) * 100)}%
        </span>
      ))}
    </div>
  );
}

// ============= CARD =============

function CandidateCard({
  candidate,
  isDragging,
  onOpen,
  onDrag,
}: {
  candidate: Candidate;
  isDragging: boolean;
  onOpen: () => void;
  onDrag: (id: string | null) => void;
}) {
  const isStuck = candidate.days >= STUCK && candidate.stage < LAST;
  return (
    <button
      type="button"
      draggable
      onDragStart={event => {
        event.dataTransfer.setData('text/plain', candidate.id);
        event.dataTransfer.effectAllowed = 'move';
        onDrag(candidate.id);
      }}
      onDragEnd={() => onDrag(null)}
      onClick={onOpen}
      {...stylex.props(s.card, isDragging && s.cardDrag)}>
      <span {...stylex.props(s.cardTop)}>
        <Avatar name={candidate.name} size={32} />
        <span style={{minWidth: 0}}>
          <span {...stylex.props(s.cardName)}>{candidate.name}</span>
          <span {...stylex.props(s.sub)}>{candidate.from}</span>
        </span>
      </span>
      {candidate.notes.length > 0 && (
        <span
          role="img"
          aria-label={candidate.notes.map(note => \`\${note.who}: \${VERDICT[note.verdict]}\`).join(', ')}
          {...stylex.props(s.votes)}>
          {candidate.notes.map(note => (
            <span key={note.who} style={VOTE_LOOK[note.verdict]} {...stylex.props(s.vote)} />
          ))}
        </span>
      )}
      <span {...stylex.props(s.cardFoot)}>
        <span>{candidate.next}</span>
        {candidate.stage < LAST && (
          <span {...stylex.props(s.wait, isStuck && s.stuck)}>
            {candidate.days === 0 ? 'Today' : \`\${candidate.days}d\`}
          </span>
        )}
      </span>
    </button>
  );
}

// ============= CANDIDATE =============

function CandidateDetail({
  candidate,
  onClose,
  onMove,
  onPass,
  onBook,
}: {
  candidate: Candidate;
  onClose: () => void;
  onMove: (stage: number) => void;
  onPass: () => void;
  onBook: (next: string) => void;
}) {
  const seen = candidate.notes.map(note => note.who);
  const [who, setWho] = useState<string[]>(() => {
    const fresh = PANEL.filter(name => !seen.includes(name));
    return fresh.length > 0 ? fresh.slice(0, 1) : ['Marcus Webb'];
  });
  const [slot, setSlot] = useState<[number, number] | null>(null);
  const [isBooked, setIsBooked] = useState(false);
  const canBook = candidate.stage === 1 || candidate.stage === 2;
  const open = WEEK.reduce(
    (sum, _, day) => sum + HOURS.filter((_hour, hour) => isFree(who, day, hour)).length,
    0,
  );
  const toggle = (name: string) => {
    const next = who.includes(name) ? who.filter(item => item !== name) : [...who, name];
    if (next.length === 0) return;
    setWho(next);
    setIsBooked(false);
    if (slot && !isFree(next, slot[0], slot[1])) setSlot(null);
  };
  const firsts = who.map(name => name.split(' ')[0]);
  const people = firsts.length > 1 ? \`\${firsts.slice(0, -1).join(', ')} and \${firsts[firsts.length - 1]}\` : firsts[0];
  const first = candidate.name.split(' ')[0];

  return (
    <div {...stylex.props(s.detail)}>
      <div {...stylex.props(s.detailTop)}>
        <Avatar name={candidate.name} size={48} />
        <div>
          <h2 {...stylex.props(s.detailName)}>{candidate.name}</h2>
          <span {...stylex.props(s.job)}>{candidate.job}</span>
        </div>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <div {...stylex.props(s.detailBody)}>
        <span {...stylex.props(s.sub)}>
          {candidate.from}.{' '}
          {candidate.stage === LAST
            ? 'Hired'
            : candidate.days === 0
              ? \`Moved to \${STAGES[candidate.stage].toLowerCase()} today\`
              : \`\${candidate.days} \${candidate.days === 1 ? 'day' : 'days'} at the \${STAGES[candidate.stage].toLowerCase()} stage\`}
          .
        </span>

        {canBook && (
          <section {...stylex.props(s.section)}>
            <h3 {...stylex.props(s.sectionTitle)}>Book the next interview</h3>
            <div role="group" aria-label="Interviewers" {...stylex.props(s.faces)}>
              {PANEL.map(name => {
                const isOn = who.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => toggle(name)}
                    {...stylex.props(s.face, isOn && s.faceOn)}>
                    <span aria-hidden="true" {...stylex.props(s.faceDot)}>
                      <Icon icon={isOn ? CheckIcon : PlusIcon} size="xsm" color="inherit" />
                    </span>
                    {name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
            <div {...stylex.props(s.week)}>
              <span />
              {WEEK.map(day => (
                <span key={day} {...stylex.props(s.weekHead)}>
                  {day}
                </span>
              ))}
              {HOURS.map((label, hour) => [
                <span key={label} {...stylex.props(s.hour)}>
                  {label}
                </span>,
                ...WEEK.map((day, index) => {
                  const canPick = isFree(who, index, hour);
                  const isOn = slot !== null && slot[0] === index && slot[1] === hour;
                  return canPick ? (
                    <button
                      key={\`\${day}-\${label}\`}
                      type="button"
                      aria-pressed={isOn}
                      aria-label={\`\${WEEK_FULL[index]}, \${hourLabel(hour)}\`}
                      onClick={() => {
                        setSlot([index, hour]);
                        setIsBooked(false);
                      }}
                      {...stylex.props(s.slot, s.slotFree, isOn && s.slotOn)}>
                      {isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
                    </button>
                  ) : (
                    <span key={\`\${day}-\${label}\`} {...stylex.props(s.slot)} />
                  );
                }),
              ])}
            </div>
            <div aria-live="polite" {...stylex.props(s.book)}>
              {isBooked && slot ? (
                <span {...stylex.props(s.booked)}>
                  <Icon icon={CheckIcon} size="sm" color="inherit" />
                  Booked. {first} and {people} have the invite.
                </span>
              ) : (
                <>
                  <span>
                    {slot
                      ? \`\${WEEK_FULL[slot[0]]}, \${hourLabel(slot[1])} with \${people}\`
                      : open === 0
                        ? \`\${people} have no free hour in common\`
                        : \`\${open} open hours with \${people}\`}
                  </span>
                  <Button
                    label="Send invite"
                    style={{flexShrink: 0}}
                    isDisabled={slot === null}
                    onClick={() => {
                      if (!slot) return;
                      setIsBooked(true);
                      onBook(\`\${WEEK_FULL[slot[0]]}, \${hourLabel(slot[1])}\`);
                    }}
                  />
                </>
              )}
            </div>
          </section>
        )}

        <section {...stylex.props(s.section)}>
          <h3 {...stylex.props(s.sectionTitle)}>What people thought</h3>
          {candidate.notes.length === 0 ? (
            <p style={{margin: 0, marginBlockStart: 4}} {...stylex.props(s.sub)}>
              Nobody has talked with {first} yet.
            </p>
          ) : (
            <ul {...stylex.props(s.notes)}>
              {candidate.notes.map(note => (
                <li key={note.who} {...stylex.props(s.note)}>
                  <Avatar name={note.who} size={32} />
                  <div>
                    <div {...stylex.props(s.noteTop)}>
                      {note.who}
                      <span style={VERDICT_LOOK[note.verdict]} {...stylex.props(s.verdict)}>
                        {VERDICT[note.verdict]}
                      </span>
                    </div>
                    <p {...stylex.props(s.noteText)}>{note.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {candidate.stage < LAST && (
        <div {...stylex.props(s.foot)}>
          <Button label={\`Say no to \${first}\`} variant="ghost" onClick={onPass} />
          <Button
            label={candidate.stage === LAST - 1 ? 'Mark as hired' : \`Move to \${STAGES[candidate.stage + 1].toLowerCase()}\`}
            variant="primary"
            onClick={() => onMove(candidate.stage + 1)}
          />
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

const NEXT_STEP = ['Read application', 'Set up a call', 'Schedule interviews', 'Write the offer', 'Send the welcome note'];
const SOURCES = ['Careers page', 'We reached out', 'Referred by Dana'];

export default function HrRecruitingPipeline() {
  const isPhone = useMediaQuery('(max-width: 759px)');
  const [candidates, setCandidates] = useState(CANDIDATES);
  const [left, setLeft] = useState(LEFT_BEFORE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [stage, setStage] = useState(2);
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [source, setSource] = useState(SOURCES[0]);

  // Reached a stage: everyone at or past it, plus people who left at or past it.
  const reach = STAGES.map(
    (_, index) =>
      candidates.filter(item => item.stage >= index).length +
      left.slice(index).reduce((sum, count) => sum + count, 0),
  );
  const words = query.trim().toLowerCase();
  const shown = candidates.filter(item => \`\${item.name} \${item.job} \${item.from}\`.toLowerCase().includes(words));
  const hired = candidates.filter(item => item.stage === LAST).length;
  const open = candidates.find(item => item.id === openId) ?? null;

  const move = (id: string, to: number) =>
    setCandidates(list =>
      list.map(item =>
        item.id === id && item.stage !== to ? {...item, stage: to, days: 0, next: NEXT_STEP[to]} : item,
      ),
    );
  const pass = (candidate: Candidate) => {
    setLeft(list => list.map((count, index) => (index === candidate.stage ? count + 1 : count)));
    setCandidates(list => list.filter(item => item.id !== candidate.id));
    setOpenId(null);
  };
  const drop = (event: DragEvent, to: number) => {
    event.preventDefault();
    move(event.dataTransfer.getData('text/plain'), to);
    setDragId(null);
    setOverStage(null);
  };
  const add = () => {
    const full = name.trim();
    if (full === '') return;
    setCandidates(list => [
      {...person(full, 'Added by you', source, 0, 0, NEXT_STEP[0]), id: \`added-\${list.length}-\${full.length}\`},
      ...list,
    ]);
    setName('');
    setIsAdding(false);
    setStage(0);
  };

  const column = (index: number) => {
    const list = shown.filter(item => item.stage === index).sort((a, b) => b.days - a.days);
    return (
      <ul
        key={STAGES[index]}
        aria-label={STAGES[index]}
        onDragOver={event => {
          event.preventDefault();
          if (overStage !== index) setOverStage(index);
        }}
        onDragLeave={() => setOverStage(null)}
        onDrop={event => drop(event, index)}
        {...stylex.props(s.column, dragId !== null && overStage === index && s.columnOver)}>
        {list.map(candidate => (
          <li key={candidate.id}>
            <CandidateCard
              candidate={candidate}
              isDragging={dragId === candidate.id}
              onOpen={() => setOpenId(candidate.id)}
              onDrag={setDragId}
            />
          </li>
        ))}
        {list.length === 0 && (
          <li {...stylex.props(s.nobody)}>{words ? 'No matches here' : 'Nobody at this stage'}</li>
        )}
      </ul>
    );
  };

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="32" height="32" rx="9.500" fill="var(--color-accent)" />
                <path d="M6 7.500c7 0 6 5 12 6.200V18.300C12 19.500 13 24.500 6 24.500Z" fill="var(--color-on-accent)" />
                <circle cx="23.500" cy="16" r="3" fill="var(--color-on-accent)" fillOpacity="0.7" />
              </svg>
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Senior platform engineer
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {hired >= 2 ? 'Both seats filled' : \`\${hired} of 2 seats filled, closes July 31\`}
                </span>
              </div>
              {!isPhone && (
                <div {...stylex.props(s.search)}>
                  <TextInput
                    label="Find a candidate"
                    isLabelHidden
                    width="100%"
                    placeholder="Find a candidate"
                    startIcon={SearchIcon}
                    hasClear
                    value={query}
                    onChange={setQuery}
                  />
                </div>
              )}
              <Button
                label={isPhone ? 'Add' : 'Add candidate'}
                variant="primary"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => setIsAdding(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Pipeline" isScrollable={false}>
            <div {...stylex.props(s.board)}>
              <div {...stylex.props(s.inner)}>
                {!isPhone && (
                  <div {...stylex.props(s.heads)}>
                    {STAGES.map((item, index) => {
                      const count = candidates.filter(candidate => candidate.stage === index).length;
                      const stuck = candidates.filter(
                        candidate => candidate.stage === index && candidate.days >= STUCK && index < LAST,
                      ).length;
                      return (
                        <div key={item} {...stylex.props(s.head)}>
                          <h2 {...stylex.props(s.headName)}>{item}</h2>
                          <span {...stylex.props(s.sub)}>
                            {count} here now
                            {stuck > 0 && <span {...stylex.props(s.stuck)}>, {stuck} waiting long</span>}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div style={isPhone ? {marginBlockStart: 8} : undefined}>
                  <Funnel reach={reach} />
                </div>
                {isPhone && (
                  <div role="tablist" aria-label="Stages" {...stylex.props(s.tabs)}>
                    {STAGES.map((item, index) => (
                      <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={index === stage}
                        onClick={() => setStage(index)}
                        {...stylex.props(s.tab, index === stage && s.tabOn)}>
                        {item === 'Phone call' ? 'Call' : item}
                        <span>{candidates.filter(candidate => candidate.stage === index).length}</span>
                      </button>
                    ))}
                  </div>
                )}
                {shown.length === 0 ? (
                  <EmptyState
                    title={\`No candidates match “\${query.trim()}”\`}
                    description="Try a last name, a company, or who referred them."
                    actions={<Button label="Clear search" onClick={() => setQuery('')} />}
                  />
                ) : (
                  <div {...stylex.props(s.columns)}>
                    {isPhone ? column(stage) : STAGES.map((_, index) => column(index))}
                  </div>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />
      <Drawer
        isOpen={open !== null}
        onOpenChange={isOpen => {
          if (!isOpen) setOpenId(null);
        }}
        side="end"
        width={480}
        experimental={{isFullWidthOnMobile: true}}
        padding={0}
        label={open?.name ?? 'Candidate'}>
        {open && (
          <CandidateDetail
            key={\`\${open.id}-\${open.stage}\`}
            candidate={open}
            onClose={() => setOpenId(null)}
            onMove={to => {
              move(open.id, to);
              setStage(to);
            }}
            onPass={() => pass(open)}
            onBook={next =>
              setCandidates(list => list.map(item => (item.id === open.id ? {...item, next} : item)))
            }
          />
        )}
      </Drawer>
      <Dialog isOpen={isAdding} onOpenChange={setIsAdding} width={440} purpose="form">
        <DialogHeader title="Add a candidate" onOpenChange={setIsAdding} />
        <form
          onSubmit={event => {
            event.preventDefault();
            add();
          }}
          {...stylex.props(s.form)}>
          <TextInput label="Name" width="100%" value={name} onChange={setName} hasAutoFocus />
          <Selector label="Where they came from" width="100%" value={source} options={SOURCES} onChange={setSource} />
          <div {...stylex.props(s.formRow)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsAdding(false)} />
            <Button label="Add to applied" variant="primary" type="submit" isDisabled={name.trim() === ''} />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
`;export{e as default};