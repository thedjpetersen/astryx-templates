var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Candidate Profile: everything the hiring manager needs the day before a
 * debrief, with the disagreements in plain sight.
 *
 * Frame: LayoutHeader 52 (breadcrumbs, stage actions) | LayoutContent, one
 * scrolling column (identity, stage track, scorecard matrix, notes)
 * | LayoutPanel end 440 (resume, work sample, details).
 *
 * The matrix is skills by interviewers. Pick a tile to read the evidence
 * behind it; pick a skill to mark the resume lines that speak to it. The
 * signed-in user is the hiring manager, who still owes a scorecard: writing it
 * fills a column, changes the tally and clears one of the two blockers on the
 * offer.
 *
 * Responsive contract:
 * - >=1180px: matrix column with the document panel.
 * - <1180px: the document panel moves under the matrix.
 * - <720px: the matrix becomes one block per interviewer.
 *
 * Fixture policy: fixed July 2026 dates, no clocks, no randomness, no network.
 */

import {Fragment, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/core/Breadcrumbs';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {
  BellIcon,
  CheckIcon,
  FileTextIcon,
  MailIcon,
  MapPinIcon,
  PencilLineIcon,
  PhoneIcon,
} from 'lucide-react';

// ============= THE CANDIDATE =============

type Rate = 1 | 2 | 3 | 4;
type SkillId = 'design' | 'reliability' | 'automation' | 'debugging' | 'communication' | 'teamwork';
type StageId = 'applied' | 'screen' | 'onsite' | 'offer' | 'hired';

const RATE_WORD: Record<Rate, string> = {1: 'Strong no', 2: 'No', 3: 'Yes', 4: 'Strong yes'};
const RATES: Rate[] = [1, 2, 3, 4];

const SKILLS: {id: SkillId; label: string}[] = [
  {id: 'design', label: 'System design'},
  {id: 'reliability', label: 'Reliability'},
  {id: 'automation', label: 'Automation'},
  {id: 'debugging', label: 'Debugging'},
  {id: 'communication', label: 'Communication'},
  {id: 'teamwork', label: 'Teamwork'},
];

interface Card {
  id: string;
  who: string;
  first: string;
  role: string;
  interview: string;
  when: string;
  covers: SkillId[];
  overall: Rate | null;
  summary: string;
  ratings: Partial<Record<SkillId, {rate: Rate; note: string}>>;
}

const CARDS: Card[] = [
  {
    id: 'screen', who: 'Nadia Osei', first: 'Nadia', role: 'Staff engineer', interview: 'Phone screen', when: 'Jun 19',
    covers: ['design', 'automation', 'communication'], overall: 4,
    summary: 'He has already run the platform program we want to start, at a company one size up from us.',
    ratings: {
      design: {rate: 3, note: 'Described the service mesh migration well. I wanted more on what he would do differently.'},
      automation: {rate: 4, note: 'Built a deploy pipeline 40 teams chose to use. He had the adoption numbers ready.'},
      communication: {rate: 4, note: 'Answers the question first, then explains. Rare.'},
    },
  },
  {
    id: 'design', who: 'Priya Raman', first: 'Priya', role: 'VP Engineering', interview: 'System design', when: 'Jul 1',
    covers: ['design', 'reliability', 'communication'], overall: 4,
    summary: 'Best design interview we have had this year. He asked for the failure cases before I offered them.',
    ratings: {
      design: {rate: 4, note: 'Split the event backbone into cells before I raised blast radius. Every failure I threw at it stayed inside one cell.'},
      reliability: {rate: 3, note: 'Good instincts on retries and backpressure. Did not bring up cost until I asked.'},
      communication: {rate: 3, note: 'Clear diagram and clear steps. Moved a little fast through the storage choice.'},
    },
  },
  {
    id: 'infra', who: 'Tom Okonkwo', first: 'Tom', role: 'IT and Security', interview: 'Live outage', when: 'Jul 2',
    covers: ['reliability', 'automation', 'debugging'], overall: 3,
    summary: 'Calm and organized, though he went for the rollback before he had found the cause.',
    ratings: {
      reliability: {rate: 4, note: 'Called out customer impact in the first minute and kept a timeline as he went.'},
      automation: {rate: 3, note: 'Turned the fix into a pre-deploy check without being asked.'},
      debugging: {rate: 2, note: 'Rolled back at minute six without reading the connection pool graph. It worked, but he could not say why.'},
    },
  },
  {
    id: 'collab', who: 'Sofia Ortiz', first: 'Sofia', role: 'Design lead', interview: 'Collaboration', when: 'Jul 6',
    covers: ['communication', 'teamwork'], overall: null, summary: '', ratings: {},
  },
  {
    id: 'values', who: 'Marcus Webb', first: 'You', role: 'Hiring manager', interview: 'Final chat', when: 'Jul 7',
    covers: ['debugging', 'teamwork'], overall: null, summary: '', ratings: {},
  },
];

const STAGES: {id: StageId; label: string; note: string}[] = [
  {id: 'applied', label: 'Applied', note: 'Jun 9'},
  {id: 'screen', label: 'Screen', note: 'Jun 15'},
  {id: 'onsite', label: 'Onsite', note: 'Jun 27'},
  {id: 'offer', label: 'Offer', note: ''},
  {id: 'hired', label: 'Hired', note: ''},
];

const JOBS: {company: string; title: string; span: string; lines: {text: string; skills: SkillId[]}[]}[] = [
  {
    company: 'Northwind Grid', title: 'Staff Infrastructure Engineer', span: '2022 to now',
    lines: [
      {text: 'Moved 900 services from a homegrown mesh to Envoy across four regions. Cross-region p99 latency fell 34%.', skills: ['design', 'reliability']},
      {text: 'Built the deploy pipeline 40 teams now use. Failed changes fell from 8.1% to 2.3%.', skills: ['automation']},
      {text: 'Leads on-call for 600 nodes. Wrote the incident review guide the whole company follows.', skills: ['reliability', 'debugging', 'communication']},
    ],
  },
  {
    company: 'Datavine', title: 'Senior Platform Engineer', span: '2018 to 2022',
    lines: [
      {text: 'Grew the Kubernetes platform from 3 clusters to 27, with tenant isolation and per-team cost reports.', skills: ['design']},
      {text: 'Replaced 12,000 lines of copied config with one Terraform library.', skills: ['automation']},
      {text: 'Mentored four engineers, two of whom now lead teams.', skills: ['teamwork']},
    ],
  },
  {
    company: 'Helios Cloud', title: 'Software Engineer', span: '2015 to 2018',
    lines: [
      {text: 'Shipped metrics ingestion in Go at 2 million points a second. Joined the first on-call rotation.', skills: ['reliability', 'debugging']},
    ],
  },
];

const DETAILS: [string, string][] = [
  ['Role', 'Senior Platform Engineer, L5'],
  ['Source', 'LinkedIn, found by Dana Whitfield'],
  ['Wants', '$185,000 base'],
  ['Our range', '$153,000 to $191,000'],
  ['Can start', 'August 17, after four weeks’ notice'],
  ['Other offers', 'One, expires July 15'],
  ['Work permit', 'US citizen'],
];

interface Note {id: string; who: string; when: string; text: string}

const NOTES: Note[] = [
  {id: 'n1', who: 'Dana Whitfield', when: 'Today, 9:10 AM', text: 'Kwame told me his other offer expires July 15. If the debrief goes well I’d like to call him Thursday afternoon.'},
  {id: 'n2', who: 'Priya Raman', when: 'Jul 1', text: 'If we hire him, I’d put him on the event backbone from day one.'},
];

// ============= STYLES =============

const NARROW = '@media (max-width: 719px)';
const HOVER = '@media (hover: hover)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 8, height: 52, paddingInline: {default: 20, [NARROW]: 16}},
  crumbs: {flex: 1, minWidth: 0, overflow: 'hidden'},
  mark: {width: 24, height: 24, flexShrink: 0, marginInlineEnd: 4},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  h2: {margin: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600, letterSpacing: '-0.01em'},

  page: {
    display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1000, marginInline: 'auto', boxSizing: 'border-box',
    paddingInline: {default: 28, [NARROW]: 16}, paddingBlock: {default: '24px 48px', [NARROW]: '18px 40px'},
  },

  // ---- identity ----
  who: {display: 'flex', alignItems: 'center', gap: 16},
  face: {width: {default: 72, [NARROW]: 56}, height: {default: 72, [NARROW]: 56}, borderRadius: 22, flexShrink: 0, overflow: 'hidden'},
  name: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: {default: 30, [NARROW]: 24}, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.025em'},
  headline: {margin: 0, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  facts: {display: 'flex', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginBlockStart: 14},
  fact: {display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},

  // ---- stage track ----
  track: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4, margin: 0, padding: 0, listStyle: 'none'},
  stage: {
    display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 6, minWidth: 0,
    paddingInline: {default: 12, [NARROW]: 8}, paddingBlock: 8, fontSize: {default: 13, [NARROW]: 12}, lineHeight: '18px', fontWeight: 500,
    backgroundColor: 'var(--color-overlay-hover)', color: 'var(--color-text-secondary)',
    borderStartStartRadius: {default: 6, ':first-child': 12}, borderEndStartRadius: {default: 6, ':first-child': 12},
    borderStartEndRadius: {default: 6, ':last-child': 12}, borderEndEndRadius: {default: 6, ':last-child': 12},
  },
  stagePast: {backgroundColor: 'var(--cp-tint)', color: 'var(--cp-text)'},
  stageNow: {backgroundColor: 'var(--cp-brand)', color: 'var(--cp-on)', fontWeight: 600},
  stageOut: {backgroundColor: 'var(--cp-no-tint)', color: 'var(--cp-no-text)'},
  stageDate: {fontWeight: 400, opacity: 0.85, fontVariantNumeric: 'tabular-nums'},

  // ---- matrix ----
  matrixHead: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, rowGap: 2, marginBlockEnd: 12},
  matrix: {
    display: 'grid', gridTemplateColumns: '128px repeat(5, minmax(0, 1fr))', gap: 4,
    padding: 16, borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)',
  },
  judge: {display: 'flex', flexDirection: 'column', gap: 2, paddingInline: 4, paddingBlockEnd: 10, minWidth: 0},
  judgeName: {display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: '20px', fontWeight: 600},
  skill: {
    display: 'flex', alignItems: 'center', minHeight: 40, padding: 0, paddingInline: 8, marginInlineStart: -8, border: 'none', borderRadius: 8, font: 'inherit', fontSize: 14, lineHeight: '18px', textAlign: 'start',
    color: 'var(--color-text-primary)', cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  skillOn: {backgroundColor: 'var(--cp-mark)', color: 'var(--cp-on-mark)', fontWeight: 600},
  skillAll: {display: 'flex', alignItems: 'center', minHeight: 44, marginBlockEnd: 8, fontSize: 14, fontWeight: 600},
  tile: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 40, minWidth: 0, padding: 4, border: 'none', borderRadius: 8,
    font: 'inherit', fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2,
    filter: {default: 'none', [HOVER]: {default: 'none', ':hover': 'brightness(0.96)'}},
  },
  tileAll: {minHeight: 44, marginBlockEnd: 8, fontSize: 14},
  tileOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-text-primary)'},
  tileNone: {cursor: 'default', backgroundColor: 'transparent'},
  tileWait: {cursor: 'default', backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)', color: 'var(--color-text-secondary)', fontWeight: 400},
  dash: {width: 10, height: 2, borderRadius: 1, backgroundColor: 'var(--color-border-emphasized)'},
  proof: {gridColumn: '1 / -1', display: 'flex', gap: 12, marginBlockStart: 12, paddingBlockStart: 16, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  proofText: {margin: 0, fontSize: 16, lineHeight: '24px', textWrap: 'pretty'},

  // ---- matrix on phones ----
  stack: {borderRadius: 16, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border)'},
  block: {padding: 16, display: 'flex', flexDirection: 'column', gap: 10, borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  blockTop: {display: 'flex', alignItems: 'center', gap: 10},
  blockRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', alignItems: 'center', gap: 8, fontSize: 14},
  pill: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 30, paddingInline: 10, borderRadius: 8, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap'},

  // ---- notes ----
  notes: {display: 'flex', flexDirection: 'column', gap: 18},
  note: {display: 'flex', gap: 12},
  noteBody: {margin: 0, fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  noteName: {fontSize: 14, lineHeight: '20px', fontWeight: 600, marginInlineEnd: 8},
  composer: {display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end'},

  // ---- documents ----
  docs: {display: 'flex', flexDirection: 'column', gap: 16, padding: {default: 20, [NARROW]: 0}},
  docsInline: {padding: 0},
  paper: {
    paddingInline: {default: 28, [NARROW]: 20}, paddingBlock: 28, borderRadius: 6, backgroundColor: 'var(--color-background-card)', boxShadow: 'var(--shadow-med)',
    fontSize: 13, lineHeight: '19px', display: 'flex', flexDirection: 'column', gap: 18,
  },
  paperName: {margin: 0, fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 26, lineHeight: '30px', fontWeight: 400, letterSpacing: '-0.01em'},
  job: {display: 'flex', flexDirection: 'column', gap: 6},
  jobTop: {display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px'},
  bullets: {margin: 0, paddingInlineStart: 16, listStyleType: 'disc', display: 'flex', flexDirection: 'column', gap: 5},
  hit: {backgroundColor: 'var(--cp-mark)', color: 'var(--cp-on-mark)', boxDecorationBreak: 'clone', paddingBlock: 2, borderRadius: 3},
  board: {display: 'block', width: '100%', borderRadius: 12, backgroundColor: 'var(--color-background-card)', boxShadow: '0 0 0 1px var(--color-border)'},
  list: {margin: 0, display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr)', rowGap: 14, columnGap: 12, fontSize: 14, lineHeight: '20px'},
  value: {margin: 0},

  // ---- dialogs ----
  form: {display: 'flex', flexDirection: 'column', gap: 18, padding: 20},
  field: {display: 'flex', flexDirection: 'column', gap: 6},
  fieldLabel: {fontSize: 14, lineHeight: '20px', fontWeight: 600},
  picker: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4},
  choice: {backgroundColor: 'var(--color-overlay-hover)', color: 'var(--color-text-primary)', fontWeight: 500},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 8},
  missing: {margin: 0, paddingInlineStart: 18, listStyleType: 'disc', fontSize: 14, lineHeight: '22px'},
});

const ROOT = {
  '--cp-brand': 'light-dark(#5a3fd0, #a996ff)',
  '--cp-on': 'light-dark(#ffffff, #1a1038)',
  '--cp-text': 'light-dark(#4730ae, #c3b6ff)',
  '--cp-tint': 'light-dark(#e2dcfb, #2f2850)',
  '--cp-yes': 'light-dark(#17803d, #45c472)',
  '--cp-on-yes': 'light-dark(#ffffff, #06230f)',
  '--cp-yes-tint': 'light-dark(#d3efdb, #1b3a27)',
  '--cp-yes-text': 'light-dark(#0f5a2a, #92e2ae)',
  '--cp-no': 'light-dark(#c02a36, #f0727b)',
  '--cp-on-no': 'light-dark(#ffffff, #2c0508)',
  '--cp-no-tint': 'light-dark(#fbdcdc, #4a2023)',
  '--cp-no-text': 'light-dark(#8f1a25, #ffaeb3)',
  '--cp-mark': 'light-dark(#ffe98a, #5a4a10)',
  '--cp-on-mark': 'light-dark(#2f2700, #ffeeb0)',
  height: '100dvh',
} as CSSProperties;

const TONE: Record<Rate, CSSProperties> = {
  1: {backgroundColor: 'var(--cp-no)', color: 'var(--cp-on-no)'},
  2: {backgroundColor: 'var(--cp-no-tint)', color: 'var(--cp-no-text)'},
  3: {backgroundColor: 'var(--cp-yes-tint)', color: 'var(--cp-yes-text)'},
  4: {backgroundColor: 'var(--cp-yes)', color: 'var(--cp-on-yes)'},
};

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...stylex.props(s.mark)}>
      <rect width="24" height="24" rx="7" fill="var(--cp-brand)" />
      <path d="M7 17.5V6.5M17 17.5V6.5M7 13c2-2.6 8 .6 10-2" fill="none" stroke="var(--cp-on)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function Face() {
  return (
    <svg viewBox="0 0 72 72" role="img" aria-label="Kwame Mensah" {...stylex.props(s.face)}>
      <rect width="72" height="72" fill="#e9b872" />
      <circle cx="54" cy="16" r="20" fill="#f3d29a" />
      <path d="M8 76c1-17 12-24 28-24s27 7 28 24Z" fill="#2f4a6d" />
      <path d="M28 46h16v10c-3 5-13 5-16 0Z" fill="#5f3a25" />
      <ellipse cx="36" cy="34" rx="13" ry="16" fill="#74482f" />
      <path d="M22 32c-2-14 6-19 14-19s16 5 14 19c-2-6-5-9-14-9s-12 3-14 9Z" fill="#1c1512" />
      <path d="M24 39c2 11 7 13 12 13s10-2 12-13c-3 5-6 5-12 5s-9 0-12-5Z" fill="#241a15" />
      <path d="M32 44.5c2.5 1.6 5.5 1.6 8 0" stroke="#f4e3d3" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <g fill="none" stroke="#14100d" strokeWidth="1.5"><circle cx="30.5" cy="34" r="4" /><circle cx="41.5" cy="34" r="4" /><path d="M34.5 34h3" /></g>
    </svg>
  );
}

function StageTrack({stage, isOut}: {stage: StageId; isOut: boolean}) {
  const at = STAGES.findIndex(x => x.id === stage);
  return (
    <ol {...stylex.props(s.track)} aria-label="Hiring stage">
      {STAGES.map((x, i) => {
        const isPast = i < at;
        const isNow = i === at;
        const isEnd = isNow && isOut;
        return (
          <li key={x.id} aria-current={isNow ? 'step' : undefined} {...stylex.props(s.stage, isPast && s.stagePast, isNow && s.stageNow, isEnd && s.stageOut)}>
            <span>{isEnd ? 'Rejected' : x.label}</span>
            <span {...stylex.props(s.stageDate)}>{isPast || isNow ? x.note || 'Jul 8' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

interface Picked {card: string; skill: SkillId | 'overall'}

interface MatrixProps {
  cards: Card[];
  picked: Picked;
  skill: SkillId | null;
  nudged: boolean;
  onPick: (p: Picked) => void;
  onSkill: (id: SkillId) => void;
  onNudge: () => void;
  onWrite: () => void;
}

function Proof({cards, picked}: {cards: Card[]; picked: Picked}) {
  const card = cards.find(c => c.id === picked.card);
  if (card == null || card.overall == null) return null;
  const entry = picked.skill === 'overall' ? {rate: card.overall, note: card.summary} : card.ratings[picked.skill];
  if (entry == null) return null;
  const about = picked.skill === 'overall' ? 'overall' : \`on \${SKILLS.find(k => k.id === picked.skill)?.label.toLowerCase()}\`;
  return (
    <div {...stylex.props(s.proof)} aria-live="polite">
      <Avatar name={card.who} size={32} />
      <div>
        <p {...stylex.props(s.proofText)}>{entry.note}</p>
        <div {...stylex.props(s.quiet)}>{card.who}, {RATE_WORD[entry.rate].toLowerCase()} {about}</div>
      </div>
    </div>
  );
}

function Matrix(props: MatrixProps) {
  const {cards, picked, skill, nudged, onPick, onSkill, onNudge, onWrite} = props;
  return (
    <div {...stylex.props(s.matrix)}>
      <span />
      {cards.map(c => (
        <div key={c.id} {...stylex.props(s.judge)}>
          <span {...stylex.props(s.judgeName)}><Avatar name={c.who} size={20} />{c.first}</span>
          <span {...stylex.props(s.quiet)}>{c.interview}</span>
          <span {...stylex.props(s.quiet)}>{c.when}</span>
        </div>
      ))}
      <span {...stylex.props(s.skillAll)}>Overall</span>
      {cards.map(c => {
        const isOn = picked.card === c.id && picked.skill === 'overall';
        if (c.overall != null) {
          return (
            <button key={c.id} type="button" aria-pressed={isOn} aria-label={\`\${c.who}, overall: \${RATE_WORD[c.overall]}\`} onClick={() => onPick({card: c.id, skill: 'overall'})} style={TONE[c.overall]} {...stylex.props(s.tile, s.tileAll, isOn && s.tileOn)}>
              {RATE_WORD[c.overall]}
            </button>
          );
        }
        return c.first === 'You' ? (
          <Button key={c.id} label="Write yours" variant="primary" width="100%" style={{height: 44, borderRadius: 8, fontSize: 14}} onClick={onWrite} />
        ) : (
          <Button key={c.id} label={nudged ? 'Reminded' : 'Remind'} variant="secondary" width="100%" style={{height: 44, borderRadius: 8, fontSize: 14}} isDisabled={nudged} icon={<Icon icon={nudged ? CheckIcon : BellIcon} size="sm" color="inherit" />} onClick={onNudge} />
        );
      })}
      {SKILLS.map(k => {
        const isSkill = skill === k.id;
        return (
          <Fragment key={k.id}>
            <button type="button" aria-pressed={isSkill} onClick={() => onSkill(k.id)} {...stylex.props(s.skill, isSkill && s.skillOn)}>{k.label}</button>
            {cards.map(c => {
              const entry = c.ratings[k.id];
              const isOn = picked.card === c.id && picked.skill === k.id;
              if (entry != null) {
                return (
                  <button key={c.id} type="button" aria-pressed={isOn} aria-label={\`\${c.who}, \${k.label}: \${RATE_WORD[entry.rate]}\`} onClick={() => onPick({card: c.id, skill: k.id})} style={TONE[entry.rate]} {...stylex.props(s.tile, isOn && s.tileOn)}>
                    {RATE_WORD[entry.rate]}
                  </button>
                );
              }
              const isWaiting = c.overall == null && c.covers.includes(k.id);
              return isWaiting ? (
                <span key={c.id} {...stylex.props(s.tile, s.tileWait)}>Waiting</span>
              ) : (
                <span key={c.id} aria-label="Not covered" {...stylex.props(s.tile, s.tileNone)}><span {...stylex.props(s.dash)} /></span>
              );
            })}
          </Fragment>
        );
      })}
      <Proof cards={cards} picked={picked} />
    </div>
  );
}

function MatrixStack({cards, nudged, onNudge, onWrite}: MatrixProps) {
  return (
    <div {...stylex.props(s.stack)}>
      {cards.map(c => (
        <div key={c.id} {...stylex.props(s.block)}>
          <div {...stylex.props(s.blockTop)}>
            <Avatar name={c.who} size={36} />
            <div style={{flex: 1, minWidth: 0}}>
              <div {...stylex.props(s.judgeName)}>{c.first === 'You' ? 'You' : c.who}</div>
              <div {...stylex.props(s.quiet)}>{c.interview}, {c.when}</div>
            </div>
            {c.overall != null ? (
              <span {...stylex.props(s.pill)} style={TONE[c.overall]}>{RATE_WORD[c.overall]}</span>
            ) : c.first === 'You' ? (
              <Button label="Write yours" variant="primary" onClick={onWrite} />
            ) : (
              <Button label={nudged ? 'Reminded' : 'Remind'} isDisabled={nudged} onClick={onNudge} />
            )}
          </div>
          {c.overall != null && <p {...stylex.props(s.noteBody)}>{c.summary}</p>}
          {SKILLS.map(k => {
            const entry = c.ratings[k.id];
            return entry == null ? null : (
              <div key={k.id} {...stylex.props(s.blockRow)}>
                <span>{k.label}</span>
                <span {...stylex.props(s.pill)} style={TONE[entry.rate]}>{RATE_WORD[entry.rate]}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Resume({skill}: {skill: SkillId | null}) {
  return (
    <article {...stylex.props(s.paper)} aria-label="Resume">
      <header>
        <h3 {...stylex.props(s.paperName)}>Kwame Mensah</h3>
        <span {...stylex.props(s.quiet)}>Atlanta, Georgia. Eleven years building platforms other engineers like using.</span>
      </header>
      {JOBS.map(j => (
        <section key={j.company} {...stylex.props(s.job)}>
          <div {...stylex.props(s.jobTop)}><strong>{j.company}</strong><span {...stylex.props(s.quiet)}>{j.span}</span></div>
          <span {...stylex.props(s.quiet)}>{j.title}</span>
          <ul {...stylex.props(s.bullets)}>
            {j.lines.map(l => {
              const isHit = skill != null && l.skills.includes(skill);
              return <li key={l.text}><span {...stylex.props(isHit && s.hit)}>{l.text}</span></li>;
            })}
          </ul>
        </section>
      ))}
      <section {...stylex.props(s.job)}>
        <div {...stylex.props(s.jobTop)}><strong>Georgia Tech</strong><span {...stylex.props(s.quiet)}>2015</span></div>
        <span {...stylex.props(s.quiet)}>BS, Computer Science</span>
      </section>
    </article>
  );
}

function WorkSample() {
  const line = {fill: 'none', stroke: 'var(--color-text-secondary)', strokeWidth: 1.6, strokeLinecap: 'round'} as const;
  const cells = [0, 1, 2];
  return (
    <>
      <svg viewBox="0 0 400 330" role="img" aria-label="Whiteboard sketch of an event backbone split into three cells" {...stylex.props(s.board)}>
        <g fontFamily="var(--font-family-body)" fontSize="12" fill="var(--color-text-primary)" textAnchor="middle">
          <path d="M140 22c0-3 2-5 5-5h111c3 0 5 2 5 5v22c0 3-2 5-5 5H145c-3 0-5-2-5-5Z" {...line} />
          <text x="200" y="37">Producers</text>
          <path d="M200 50v24M196 69l4 6 4-6" {...line} />
          <path d="M92 80h217c4 0 6 2 6 6v20c0 4-2 6-6 6H92c-4 0-6-2-6-6V86c0-4 2-6 6-6Z" fill="var(--cp-tint)" stroke="var(--cp-brand)" strokeWidth="1.6" />
          <text x="200" y="100" fill="var(--cp-text)" fontWeight="600">Router, by customer</text>
          {cells.map(i => {
            const x = 18 + i * 126;
            const isDown = i === 1;
            const stroke = isDown ? 'var(--cp-no)' : 'var(--color-text-secondary)';
            return (
              <g key={i}>
                <path d={\`M\${120 + i * 80} 113C\${120 + i * 80} 130 \${x + 56} 122 \${x + 56} 142\`} {...line} stroke={stroke} strokeDasharray={isDown ? '4 5' : undefined} />
                <rect x={x} y="146" width="112" height="124" rx="10" fill={isDown ? 'var(--cp-no-tint)' : 'none'} stroke={stroke} strokeWidth="1.6" />
                <text x={x + 56} y="166" fontWeight="600" fill={isDown ? 'var(--cp-no-text)' : undefined}>Cell {i + 1}</text>
                <path d={\`M\${x + 16} 182v24c0 7 80 7 80 0v-24c0-7-80-7-80 0c0 7 80 7 80 0\`} fill="none" stroke={stroke} strokeWidth="1.4" />
                <text x={x + 56} y="205" fontSize="11">Log</text>
                <rect x={x + 16} y="226" width="80" height="30" rx="6" fill="none" stroke={stroke} strokeWidth="1.4" />
                <text x={x + 56} y="245" fontSize="11">Consumers</text>
              </g>
            );
          })}
          <text x="200" y="300" fill="var(--cp-no-text)">Cell 2 fails, a third of customers wait,</text>
          <text x="200" y="316" fill="var(--cp-no-text)">nobody else notices</text>
        </g>
      </svg>
      <div>
        <div {...stylex.props(s.fieldLabel)}>Event backbone, drawn with Priya on July 1</div>
        <p {...stylex.props(s.headline)} style={{marginBlockStart: 4}}>Kwame drew the cells first and the router second. The red cell is the failure Priya picked.</p>
      </div>
    </>
  );
}

function Documents({skill, isInline}: {skill: SkillId | null; isInline?: boolean}) {
  const [tab, setTab] = useState('resume');
  return (
    <div {...stylex.props(s.docs, isInline && s.docsInline)}>
      <SegmentedControl label="Document" value={tab} onChange={setTab} layout="fill">
        <SegmentedControlItem value="resume" label="Resume" />
        <SegmentedControlItem value="sample" label="Work sample" />
        <SegmentedControlItem value="details" label="Details" />
      </SegmentedControl>
      {tab === 'resume' && <Resume skill={skill} />}
      {tab === 'sample' && <WorkSample />}
      {tab === 'details' && (
        <dl {...stylex.props(s.list)}>
          {DETAILS.map(([k, v]) => <Fragment key={k}><dt style={{color: 'var(--color-text-secondary)'}}>{k}</dt><dd {...stylex.props(s.value)}>{v}</dd></Fragment>)}
        </dl>
      )}
    </div>
  );
}

function RatePicker({label, value, onChange}: {label: string; value: Rate | null; onChange: (r: Rate) => void}) {
  return (
    <div role="radiogroup" aria-label={label} {...stylex.props(s.field)}>
      <span {...stylex.props(s.fieldLabel)}>{label}</span>
      <div {...stylex.props(s.picker)}>
        {RATES.map(r => {
          const isOn = value === r;
          return (
            <button key={r} type="button" role="radio" aria-checked={isOn} onClick={() => onChange(r)} {...stylex.props(s.tile, s.choice)} style={isOn ? TONE[r] : undefined}>{RATE_WORD[r]}</button>
          );
        })}
      </div>
    </div>
  );
}

function ScorecardForm({onCancel, onSubmit}: {onCancel: () => void; onSubmit: (overall: Rate, debugging: Rate, teamwork: Rate, note: string) => void}) {
  const [overall, setOverall] = useState<Rate | null>(null);
  const [debugging, setDebugging] = useState<Rate | null>(null);
  const [teamwork, setTeamwork] = useState<Rate | null>(null);
  const [note, setNote] = useState('');
  const isReady = overall != null && debugging != null && teamwork != null && note.trim().length > 0;
  return (
    <div {...stylex.props(s.form)}>
      <RatePicker label="Debugging" value={debugging} onChange={setDebugging} />
      <RatePicker label="Teamwork" value={teamwork} onChange={setTeamwork} />
      <RatePicker label="Would you hire him?" value={overall} onChange={setOverall} />
      <TextArea label="What did you see?" value={note} onChange={setNote} rows={3} placeholder="One moment from the interview that decided it for you" />
      <div {...stylex.props(s.formEnd)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label="Submit scorecard" variant="primary" isDisabled={!isReady} onClick={() => {
          if (overall != null && debugging != null && teamwork != null) onSubmit(overall, debugging, teamwork, note.trim());
        }} />
      </div>
    </div>
  );
}

// ============= PAGE =============

const REASONS = ['Not enough depth for the level', 'Stronger candidate chosen', 'Pay expectations too far apart', 'Candidate withdrew'];

function verdict(cards: Card[]): string {
  const inCards = cards.filter(c => c.overall != null);
  const yes = inCards.filter(c => (c.overall ?? 0) >= 3).length;
  const missing = cards.length - inCards.length;
  const lead = yes === inCards.length ? \`All \${inCards.length} say hire\` : \`\${yes} of \${inCards.length} say hire\`;
  return missing === 0 ? \`\${lead}. Everyone has answered.\` : \`\${lead}. \${missing} still to come before tomorrow’s 1 PM debrief.\`;
}

export default function CandidateProfile() {
  const hasPanel = useMediaQuery('(min-width: 1180px)');
  const isPhone = useMediaQuery('(max-width: 719px)');
  const [cards, setCards] = useState(CARDS);
  const [picked, setPicked] = useState<Picked>({card: 'infra', skill: 'debugging'});
  const [skill, setSkill] = useState<SkillId | null>('debugging');
  const [stage, setStage] = useState<StageId>('onsite');
  const [isOut, setIsOut] = useState(false);
  const [nudged, setNudged] = useState(false);
  const [dialog, setDialog] = useState<'write' | 'offer' | 'reject' | null>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState(NOTES);
  const [draft, setDraft] = useState('');

  const waiting = cards.filter(c => c.overall == null);
  const close = () => setDialog(null);

  const moveToOffer = () => {
    setStage('offer');
    setDialog(null);
  };

  const matrix: MatrixProps = {
    cards, picked, skill, nudged,
    onPick: p => {
      setPicked(p);
      if (p.skill !== 'overall') setSkill(p.skill);
    },
    onSkill: id => setSkill(prev => (prev === id ? null : id)),
    onNudge: () => setNudged(true),
    onWrite: () => setDialog('write'),
  };

  const isActive = stage === 'onsite' && !isOut;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <div {...stylex.props(s.crumbs)}>
                <Breadcrumbs>
                  {!isPhone && <BreadcrumbItem href="#hr-candidate-profile">Senior Platform Engineer</BreadcrumbItem>}
                  <BreadcrumbItem isCurrent>Kwame Mensah</BreadcrumbItem>
                </Breadcrumbs>
              </div>
              {isActive ? (
                <>
                  <Button label="Reject" variant="ghost" onClick={() => setDialog('reject')} />
                  <Button label="Move to offer" variant="primary" onClick={() => (waiting.length > 0 ? setDialog('offer') : moveToOffer())} />
                </>
              ) : (
                <Button label="Back to onsite" variant="secondary" onClick={() => { setStage('onsite'); setIsOut(false); }} />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section>
                <div {...stylex.props(s.who)}>
                  <Face />
                  <div style={{minWidth: 0}}>
                    <h1 {...stylex.props(s.name)}>Kwame Mensah</h1>
                    <p {...stylex.props(s.headline)}>Staff Infrastructure Engineer at Northwind Grid</p>
                  </div>
                </div>
                <div {...stylex.props(s.facts)}>
                  <span {...stylex.props(s.fact)}><Icon icon={MapPinIcon} size="sm" color="inherit" />Atlanta, remote</span>
                  <span {...stylex.props(s.fact)}><Icon icon={MailIcon} size="sm" color="inherit" />kwame@kmensah.dev</span>
                  <span {...stylex.props(s.fact)}><Icon icon={PhoneIcon} size="sm" color="inherit" />(404) 555-0162</span>
                  <span {...stylex.props(s.fact)}><Icon icon={FileTextIcon} size="sm" color="inherit" />Other offer expires July 15</span>
                </div>
              </section>

              <StageTrack stage={stage} isOut={isOut} />

              <section aria-label="Scorecards">
                <div {...stylex.props(s.matrixHead)}>
                  <h2 {...stylex.props(s.h2)}>Scorecards</h2>
                  <span {...stylex.props(s.quiet)}>{verdict(cards)}</span>
                </div>
                {isPhone ? <MatrixStack {...matrix} /> : <Matrix {...matrix} />}
              </section>

              {!hasPanel && <Documents skill={skill} isInline />}

              <section {...stylex.props(s.notes)} aria-label="Notes">
                <h2 {...stylex.props(s.h2)}>Notes</h2>
                <div {...stylex.props(s.composer)}>
                  <TextArea label="Add a note" isLabelHidden width="100%" rows={2} value={draft} onChange={setDraft} placeholder="Add a note for the hiring team" />
                  {draft.trim() !== '' && (
                    <Button label="Post note" variant="primary" icon={<Icon icon={PencilLineIcon} size="sm" color="inherit" />} onClick={() => {
                      setNotes(prev => [{id: \`n\${prev.length + 1}\`, who: 'Marcus Webb', when: 'Just now', text: draft.trim()}, ...prev]);
                      setDraft('');
                    }} />
                  )}
                </div>
                {notes.map(n => (
                  <div key={n.id} {...stylex.props(s.note)}>
                    <Avatar name={n.who} size={32} />
                    <div>
                      <span {...stylex.props(s.noteName)}>{n.who}</span>
                      <span {...stylex.props(s.quiet)}>{n.when}</span>
                      <p {...stylex.props(s.noteBody)}>{n.text}</p>
                    </div>
                  </div>
                ))}
              </section>
            </div>

            <Dialog isOpen={dialog === 'write'} onOpenChange={close} width={480} purpose="form">
              <DialogHeader title="Your scorecard" subtitle="Final chat with Kwame, July 7" onOpenChange={close} />
              <ScorecardForm
                onCancel={close}
                onSubmit={(overall, debugging, teamwork, note) => {
                  setCards(prev => prev.map(c => (c.id === 'values' ? {...c, overall, summary: note, ratings: {debugging: {rate: debugging, note}, teamwork: {rate: teamwork, note}}} : c)));
                  setPicked({card: 'values', skill: 'overall'});
                  close();
                }}
              />
            </Dialog>
            <Dialog isOpen={dialog === 'offer'} onOpenChange={close} width={440}>
              <DialogHeader title="Move before everyone has answered?" onOpenChange={close} />
              <div {...stylex.props(s.form)}>
                <div>
                  <p {...stylex.props(s.noteBody)} style={{marginBlockEnd: 6}}>These scorecards are missing:</p>
                  <ul {...stylex.props(s.missing)}>{waiting.map(c => <li key={c.id}>{c.first === 'You' ? 'Yours' : c.who}, {c.interview.toLowerCase()}</li>)}</ul>
                </div>
                <div {...stylex.props(s.formEnd)}>
                  <Button label="Wait" variant="ghost" onClick={close} />
                  <Button label="Move to offer" variant="primary" onClick={moveToOffer} />
                </div>
              </div>
            </Dialog>
            <Dialog isOpen={dialog === 'reject'} onOpenChange={close} width={440} purpose="form">
              <DialogHeader title="Reject Kwame" subtitle="He won’t hear from us until Dana sends the email" onOpenChange={close} />
              <div {...stylex.props(s.form)}>
                <Selector label="Reason" options={REASONS} value={reason} onChange={setReason} />
                <div {...stylex.props(s.formEnd)}>
                  <Button label="Cancel" variant="ghost" onClick={close} />
                  <Button label="Reject" variant="destructive" onClick={() => {
                    setIsOut(true);
                    setNotes(prev => [{id: \`n\${prev.length + 1}\`, who: 'Marcus Webb', when: 'Just now', text: \`Rejected. \${reason}.\`}, ...prev]);
                    close();
                  }} />
                </div>
              </div>
            </Dialog>
          </LayoutContent>
        }
        end={hasPanel ? (
          <LayoutPanel width={440} padding={0} hasDivider label="Documents">
            <Documents skill={skill} />
          </LayoutPanel>
        ) : undefined}
      />
    </div>
  );
}
`;export{e as default};