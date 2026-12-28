var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Correction Desk: fix a published story and tell readers what changed.
 *
 * Frame: LayoutHeader 52 (paper, Publish) | LayoutPanel start 276 (stories
 * waiting) | LayoutContent (view switch and change stepper 48, then the story
 * in one 640 column) | LayoutPanel end 360 (how serious, note to readers,
 * where else it ran, approvals).
 *
 * Every change is decided inside the story, on the line where it happens. The
 * redline is a real word by word comparison, so retyping a replacement redraws
 * it. How serious the mistake is decides where the note runs and who has to
 * approve. The note writes itself from the accepted changes until someone
 * edits it. Changing the text after an approval clears the approvals.
 *
 * Keyboard: J and K step through changes, Y accepts, N leaves as is.
 *
 * Responsive contract:
 * - >=1180px: stories, article and panel side by side.
 * - 760 to 1179px: stories become a picker above the article.
 * - <760px: one column, with the panel's contents after the article.
 *
 * Color policy: Astryx tokens for chrome. Removed, added and undecided text
 * use paired light and dark values on the root. Article type is serif because
 * newspaper body type is. Illustrations are picture and keep literal color.
 *
 * Fixture policy: fixed stories and July 2026 dates. No clocks, no network.
 */

import {useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {CheckIcon, ChevronDownIcon, ChevronUpIcon} from 'lucide-react';

// ============= STORIES =============

type Tier = 1 | 2 | 3 | 4;
type Decision = 'open' | 'fix' | 'keep';

interface Change {
  id: string;
  was: string;
  now: string;
  why: string;
  source: string;
  /** How serious this mistake is on its own. */
  weight: Tier;
  /** Sentence for readers. {was} and {now} are filled in. */
  note: string;
  start: Decision;
}

type Piece = string | {change: string};

interface Outlet {
  id: string;
  name: string;
  plan: string;
}

interface Story {
  id: string;
  section: string;
  headline: string;
  dek: string;
  byline: string;
  reporter: string;
  editor: string;
  published: string;
  reported: string;
  art: 'tunnel' | 'ribs' | 'tides' | 'ballpark';
  credit: string;
  body: Piece[][];
  changes: Change[];
  outlets: Outlet[];
  isPublished?: boolean;
}

const TODAY = 'July 10, 2026';

const STORIES: Story[] = [
  {
    id: 'transit',
    section: 'Metro',
    headline: 'Transit board approved overruns months before telling riders',
    dek: 'Minutes show the vote came in a closed session, with one member against.',
    byline: 'By Cole Meredith',
    reporter: 'Cole Meredith',
    editor: 'Anneke Roos',
    published: 'July 5, 2026',
    reported: 'Reader letter',
    art: 'tunnel',
    credit: 'The harbor crossing under construction. Illustration by the Ledger',
    body: [
      [
        'The Calder Transit Authority voted to approve $86.4 million in extra spending on the Fairview Line at a closed session on ',
        {change: 'c1'},
        ', more than three months before riders or the City Council were told the project had left its budget.',
      ],
      [
        'The figure appears in board minutes the Ledger obtained through a public records request. The 9.7-mile extension was budgeted at $412 million in 2023. It is now expected to cost $498.4 million.',
      ],
      [
        '\\u201c',
        {change: 'c2'},
        ',\\u201d Alicia Fontaine, a board member, said during the session. She cast the only vote against.',
      ],
      [
        'Daniel Reyes, the authority\\u2019s ',
        {change: 'c3'},
        ', said in a statement that the board had \\u201cfollowed standard practice at every stage.\\u201d',
      ],
      [
        'Service was first promised for September 2026. Trains are now due to run in ',
        {change: 'c4'},
        ', a delay of ',
        {change: 'c5'},
        '. The authority has not said whether fares will rise to cover the gap.',
      ],
      [
        'Most of the added cost comes from the harbor crossing, where crews met loose fill that had to be shored up before digging could go on, according to three people who worked on the project.',
      ],
    ],
    changes: [
      {id: 'c1', was: 'March 12', now: 'March 19', why: 'The minutes are dated March 19. No session was held on March 12.', source: 'Minutes, cover page', weight: 3, note: 'The closed session was held on {now}, not {was}.', start: 'open'},
      {id: 'c2', was: 'We were told the contingency fund would cover the tunneling claims', now: 'We were told the contingency fund would cover this', why: 'Ms. Fontaine\\u2019s office disputes the wording. The desk recording has her saying \\u201cthis,\\u201d not \\u201cthe tunneling claims.\\u201d', source: 'Desk recording, 4 min 12 s', weight: 3, note: 'Alicia Fontaine was misquoted. She said, \\u201c{now}.\\u201d', start: 'fix'},
      {id: 'c3', was: 'chief spokesman', now: 'communications director', why: 'The authority\\u2019s directory and its own press releases use a different title.', source: 'Staff directory', weight: 3, note: 'Daniel Reyes is the authority\\u2019s {now}, not its {was}.', start: 'fix'},
      {id: 'c4', was: 'November 2027', now: 'January 2028', why: 'The board packet from June moved the opening again after we filed.', source: 'June board packet, page 2', weight: 3, note: 'Trains are due to run in {now}, not {was}.', start: 'open'},
      {id: 'c5', was: '14 months', now: '16 months', why: 'Counted from September 2026 to the new date in January 2028.', source: 'Desk arithmetic', weight: 3, note: 'That is a delay of {now}, not {was}.', start: 'open'},
    ],
    outlets: [
      {id: 'print', name: 'Print, page A1', plan: 'Runs on A2 on Saturday'},
      {id: 'mail', name: 'Morning newsletter', plan: 'Note in Saturday\\u2019s edition'},
      {id: 'post', name: 'Social post', plan: 'Reply under the original'},
    ],
  },
  {
    id: 'ribs',
    section: 'Food',
    headline: 'Short ribs that look after themselves',
    dek: 'Four hours in the oven, ten minutes of your time.',
    byline: 'By Oona Baptiste',
    reporter: 'Oona Baptiste',
    editor: 'Teo Lindqvist',
    published: 'July 8, 2026',
    reported: '31 reader comments',
    art: 'ribs',
    credit: 'Short ribs with orange and bay. Illustration by the Ledger',
    body: [
      ['The best thing about braising is that the oven does the work. Brown the ribs well, then leave them alone.'],
      [
        'Heat the oven to ',
        {change: 'r1'},
        '. Season the ribs with ',
        {change: 'r2'},
        ' and plenty of pepper, and brown them on every side in a heavy pot.',
      ],
      [
        'Add two sliced onions and cook until they are deeply ',
        {change: 'r3'},
        '. Pour in a bottle of red wine, tuck in a strip of orange peel and three bay leaves, and cover.',
      ],
      ['Cook for four hours, until the meat slides off the bone. Rest it in the pot for half an hour before you serve it.'],
    ],
    changes: [
      {id: 'r1', was: '425 degrees', now: '325 degrees', why: 'At 425 for four hours the pot boils dry. The test kitchen notes say 325.', source: 'Test kitchen card', weight: 3, note: 'The oven should be set to {now}, not {was}.', start: 'open'},
      {id: 'r2', was: 'two tablespoons of salt', now: 'two teaspoons of salt', why: 'Several readers found it too salty to eat.', source: 'Test kitchen card', weight: 3, note: 'The recipe calls for {now}, not {was}.', start: 'open'},
      {id: 'r3', was: 'carmelized', now: 'caramelized', why: 'Spelling.', source: 'Stylebook', weight: 1, note: '', start: 'fix'},
    ],
    outlets: [
      {id: 'app', name: 'Recipe app', plan: 'Updates the saved recipe'},
      {id: 'mail', name: 'Cooking newsletter', plan: 'Note at the top on Sunday'},
    ],
  },
  {
    id: 'tides',
    section: 'Obituaries',
    headline: 'Ines Halvorsen, who taught a city to read its tides, dies at 91',
    dek: 'Her hand-drawn tables hung in every wheelhouse in the harbor.',
    byline: 'By Ruth Adeyemi',
    reporter: 'Ruth Adeyemi',
    editor: 'Anneke Roos',
    published: 'July 9, 2026',
    reported: 'Call from the family',
    art: 'tides',
    credit: 'Ms. Halvorsen\\u2019s chart of the outer harbor, 1968. Illustration by the Ledger',
    body: [
      [
        'Ines ',
        {change: 't1'},
        ', whose hand-drawn tide tables guided Calder\\u2019s fishing fleet for half a century, died on Monday at her home on Lamp Street. She was 91.',
      ],
      [
        'She began measuring the harbor in 1957 with a painted stick and a school notebook. By 1968 every boat in the fleet carried her chart.',
      ],
      ['She is survived by ', {change: 't2'}, ', and four grandchildren.'],
    ],
    changes: [
      {id: 't1', was: 'Halvorson', now: 'Halvorsen', why: 'The family spells it with an e. Our headline has it right.', source: 'Family, by phone', weight: 3, note: 'Ms. Halvorsen\\u2019s family name was misspelled as {was}.', start: 'fix'},
      {id: 't2', was: 'a son, Peter', now: 'two sons, Peter and Jonas', why: 'We left out her younger son.', source: 'Family, by phone', weight: 3, note: 'She is survived by {now}, not only {was}.', start: 'fix'},
    ],
    outlets: [{id: 'print', name: 'Print, page B7', plan: 'Runs on A2 on Saturday'}],
  },
  {
    id: 'herons',
    section: 'Sports',
    headline: 'Herons take a ninth straight, in the rain',
    dek: 'A walk-off single in the eleventh sent home the 4,100 who stayed.',
    byline: 'By Marcus Delgado',
    reporter: 'Marcus Delgado',
    editor: 'Teo Lindqvist',
    published: 'July 7, 2026',
    reported: 'Copy desk',
    art: 'ballpark',
    credit: 'Pier Street Park after dark. Illustration by the Ledger',
    body: [
      ['The Calder Herons won their ninth game in a row on Tuesday, 5 to 4, on a single by Luis Amaro in the eleventh inning.'],
      ['It is ', {change: 'h1'}, ', and it nearly ended twice. The Herons trailed by three in the eighth.'],
      ['\\u201cNobody left,\\u201d said the manager, Dee Okafor. \\u201cYou can\\u2019t lose in front of people like that.\\u201d'],
    ],
    changes: [
      {id: 'h1', was: 'the longest streak in the league', now: 'the longest active streak in the league', why: 'Port Ellery won 14 straight in May.', source: 'League records', weight: 2, note: 'The Herons hold {now}. Port Ellery won 14 straight in May.', start: 'fix'},
    ],
    outlets: [],
    isPublished: true,
  },
];

// ============= HOW SERIOUS =============

interface TierInfo {
  tier: Tier;
  name: string;
  when: string;
  where: string;
  label: string;
  approvers: Array<'reporter' | 'editor' | 'standards' | 'legal' | 'top'>;
}
const TIERS: TierInfo[] = [
  {tier: 1, name: 'Quiet fix', when: 'Spelling or style', where: 'No note to readers', label: '', approvers: ['editor']},
  {tier: 2, name: 'Clarification', when: 'True, but easy to misread', where: 'Note at the end', label: 'Clarification', approvers: ['reporter', 'editor']},
  {tier: 3, name: 'Correction', when: 'A fact was wrong', where: 'Note at the end', label: 'Correction', approvers: ['reporter', 'editor', 'standards']},
  {tier: 4, name: 'Editor\\u2019s note', when: 'The story no longer holds up', where: 'Note at the top', label: 'Editor\\u2019s note', approvers: ['reporter', 'standards', 'legal', 'top']},
];
const tierInfo = (t: Tier) => TIERS[t - 1];

// ============= WORKING THE STORY =============

interface Work {
  text: Record<string, string>;
  decided: Record<string, Decision>;
  /** Null follows the most serious accepted change. */
  tier: Tier | null;
  /** Null means the note writes itself. */
  note: string | null;
  approved: string[];
  outlets: string[];
  isPublished: boolean;
}

function startWork(story: Story): Work {
  return {
    text: Object.fromEntries(story.changes.map(c => [c.id, c.now])),
    decided: Object.fromEntries(story.changes.map(c => [c.id, c.start])),
    tier: null,
    note: null,
    approved: story.isPublished ? ['reporter', 'editor'] : [],
    outlets: story.outlets.map(o => o.id),
    isPublished: story.isPublished ?? false,
  };
}

function suggestTier(story: Story, work: Work): Tier {
  const weights = story.changes.filter(c => work.decided[c.id] !== 'keep').map(c => c.weight);
  return weights.length === 0 ? 1 : (Math.max(...weights) as Tier);
}

function writeNote(story: Story, work: Work, tier: Tier): string {
  const lines = story.changes
    .filter(c => work.decided[c.id] === 'fix' && c.note !== '')
    .map(c => c.note.replaceAll('{now}', work.text[c.id]).replaceAll('{was}', c.was));
  if (tier === 1 || lines.length === 0) return '';
  const opening = tier === 2 ? 'An earlier version of this article was unclear.' : lines.length === 1 ? 'An earlier version of this article contained an error.' : 'An earlier version of this article contained errors.';
  return [opening, ...lines].join(' ');
}

type Run = {kind: 'same' | 'out' | 'in'; text: string};

/** Word by word comparison of two phrases (longest common subsequence). */
function compare(was: string, now: string): Run[] {
  const a = was.split(' ').filter(Boolean);
  const b = now.split(' ').filter(Boolean);
  const best = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const runs: Run[] = [];
  const push = (kind: Run['kind'], word: string) => {
    const last = runs[runs.length - 1];
    if (last?.kind === kind) last.text += \` \${word}\`;
    else runs.push({kind, text: word});
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push('same', a[i++]);
      j++;
    } else if (i < a.length && (j >= b.length || best[i + 1][j] >= best[i][j + 1])) push('out', a[i++]);
    else push('in', b[j++]);
  }
  return runs;
}

type ViewId = 'changes' | 'before' | 'after';

// ============= STYLES =============

const COLORS = {
  '--nd-brand': 'light-dark(#a3182f, #ff8b9b)',
  '--nd-out': 'light-dark(#a3182f, #ff9aa6)',
  '--nd-out-fill': 'light-dark(#fbe3e5, #43191f)',
  '--nd-in': 'light-dark(#0f6135, #86dfaa)',
  '--nd-in-fill': 'light-dark(#d9f2e2, #123823)',
  '--nd-open': 'light-dark(#8a5a00, #f3c063)',
  '--nd-open-fill': 'light-dark(#f2b02c, #f3c063)',
  '--nd-paper': 'light-dark(#ffffff, #1a1b1d)',
} as CSSProperties;

const SMALL = '@media (max-width: 1179px)';
const TIGHT = '@media (max-width: 959px)';
const NARROW = '@media (max-width: 759px)';
const FOCUS = '2px solid var(--color-accent)';
const SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 10, height: 52, paddingInline: 16},
  mark: {width: 26, height: 26, flexShrink: 0},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  nowrap: {whiteSpace: 'nowrap'},
  wide: {display: {default: 'inline', [NARROW]: 'none'}},
  gap: {flex: 1},
  open: {color: 'var(--nd-open)'},
  good: {color: 'var(--nd-in)'},

  // ---- stories ----
  stories: {display: 'flex', flexDirection: 'column', gap: 2, padding: 8},
  groupName: {margin: 0, paddingInline: 10, paddingBlock: '10px 4px', fontSize: 13, lineHeight: '18px', fontWeight: 600},
  story: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    width: '100%',
    boxSizing: 'border-box',
    padding: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: -2,
  },
  storyOn: {backgroundColor: 'var(--color-overlay-pressed)'},
  storyTitle: {fontFamily: SERIF, fontSize: 15, lineHeight: '20px', fontWeight: 700},
  storyFoot: {display: 'flex', justifyContent: 'space-between', gap: 8},

  // ---- article ----
  desk: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: {default: '48px minmax(0, 1fr)', [TIGHT]: 'auto minmax(0, 1fr)', [NARROW]: 'auto auto'}, height: {default: '100%', [NARROW]: 'auto'}, minHeight: 0, minWidth: 0},
  bar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: {default: 'nowrap', [TIGHT]: 'wrap'},
    gap: 10,
    paddingInline: 16,
    paddingBlock: {default: 0, [TIGHT]: 10},
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  picker: {width: {default: 260, [TIGHT]: '100%'}},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  scroll: {overflowY: {default: 'auto', [NARROW]: 'visible'}, minHeight: 0, backgroundColor: 'var(--nd-paper)'},
  article: {
    maxWidth: 640,
    marginInline: 'auto',
    boxSizing: 'content-box',
    paddingInline: {default: 32, [NARROW]: 18},
    paddingBlock: {default: '26px 72px', [NARROW]: '22px 32px'},
    fontFamily: SERIF,
  },
  section: {fontFamily: 'var(--font-family-body)', fontSize: 13, lineHeight: '18px', fontWeight: 600, color: 'var(--nd-brand)'},
  headline: {margin: 0, marginBlock: '6px 10px', fontFamily: SERIF, fontSize: {default: 34, [NARROW]: 28}, lineHeight: 1.16, fontWeight: 700, letterSpacing: '-0.012em', textWrap: 'balance'},
  dek: {margin: 0, fontFamily: SERIF, fontSize: 18, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  byline: {display: 'flex', flexWrap: 'wrap', columnGap: 12, marginBlock: '14px 18px', fontFamily: 'var(--font-family-body)', fontSize: 13, lineHeight: '18px'},
  art: {display: 'block', width: '100%', height: 'auto', borderRadius: 4},
  credit: {margin: 0, marginBlock: '6px 24px', fontFamily: 'var(--font-family-body)', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  para: {margin: 0, fontFamily: SERIF, marginBlockEnd: 18, fontSize: 18, lineHeight: '30px', textWrap: 'pretty'},

  change: {
    display: 'inline',
    borderRadius: 4,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': FOCUS},
    outlineOffset: 2,
    boxDecorationBreak: 'clone',
  },
  /** A few words read better whole, so they move to the next line together. */
  changeShort: {whiteSpace: 'nowrap'},
  changeOn: {marginInline: 3, paddingInline: 3, paddingBlock: 2, boxShadow: '0 0 0 2px var(--color-text-primary)'},
  changeKept: {textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationThickness: 2, textDecorationColor: 'var(--color-text-secondary)', textUnderlineOffset: 5},
  out: {borderRadius: 3, paddingInline: 3, backgroundColor: 'var(--nd-out-fill)', color: 'var(--nd-out)', textDecorationLine: 'line-through', textDecorationThickness: 1.5, boxDecorationBreak: 'clone'},
  in: {borderRadius: 3, paddingInline: 3, backgroundColor: 'var(--nd-in-fill)', color: 'var(--nd-in)', textDecorationLine: 'none', boxDecorationBreak: 'clone'},
  number: {
    display: 'inline-grid',
    placeItems: 'center',
    minWidth: 17,
    height: 17,
    marginInlineEnd: 5,
    borderRadius: 9,
    verticalAlign: 2,
    fontFamily: 'var(--font-family-body)',
    fontSize: 11,
    lineHeight: '17px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: 'var(--nd-open-fill)',
    color: '#2b1c00',
  },

  decide: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginBlock: '-4px 22px',
    padding: 16,
    borderRadius: 14,
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: '0 0 0 1px var(--color-border), var(--shadow-med)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
  },
  why: {margin: 0, textWrap: 'pretty'},
  decideEnd: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8},

  noteBox: {marginBlock: '6px 20px', padding: '14px 16px', borderRadius: 10, backgroundColor: 'var(--color-background-muted)', fontSize: 15, lineHeight: '24px', fontStyle: 'italic', textWrap: 'pretty'},
  noteLabel: {fontWeight: 700, fontStyle: 'normal'},

  // ---- panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 24, padding: 16},
  h2: {margin: 0, marginBlockEnd: 8, fontFamily: 'var(--font-family-heading)', fontSize: 15, lineHeight: '22px', fontWeight: 600},
  h2Row: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8},
  tiers: {display: 'flex', flexDirection: 'column', gap: 2, borderRadius: 12, padding: 4, backgroundColor: 'var(--color-background-muted)'},
  tier: {
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 10,
    padding: '7px 10px',
    borderWidth: 0,
    borderRadius: 9,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': FOCUS},
  },
  tierOn: {backgroundColor: 'var(--color-background-surface)', boxShadow: 'var(--shadow-low), 0 0 0 1px var(--color-border)'},
  strong: {display: 'block', fontWeight: 600},
  small: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  outlets: {display: 'flex', flexDirection: 'column', gap: 10},
  person: {display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 44, fontSize: 14, lineHeight: '19px'},
  people: {display: 'flex', flexDirection: 'column', gap: 4},
  approved: {display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 500, color: 'var(--nd-in)'},
});

// ============= ILLUSTRATIONS =============

/** Top edge of the wide crop used at the head of a story. */
const CROP: Record<Story['art'], number> = {tunnel: 74, ribs: 54, tides: 22, ballpark: 22};

function Art({kind}: {kind: Story['art']}) {
  return (
    <svg viewBox={\`0 \${CROP[kind]} 640 184\`} aria-hidden="true" {...stylex.props(s.art)}>
      {kind === 'tunnel' && (
        <>
          <defs>
            <radialGradient id="nd-t" cx=".5" cy=".55" r=".62">
              <stop offset="0" stopColor="#ffe9b0" />
              <stop offset=".22" stopColor="#f0a95a" />
              <stop offset=".6" stopColor="#59405a" />
              <stop offset="1" stopColor="#191a2e" />
            </radialGradient>
          </defs>
          <rect width="640" height="280" fill="#171828" />
          <circle cx="320" cy="168" r="250" fill="url(#nd-t)" />
          {[232, 186, 146, 112, 84, 62, 45].map((r, i) => (
            <g key={r} fill="none">
              <circle cx="320" cy={168 - i * 1.5} r={r} stroke="#161627" strokeWidth={13 - i * 1.5} opacity={0.82 - i * 0.05} />
              <circle cx="320" cy={168 - i * 1.5} r={r - 7 + i * 0.7} stroke="#ffd592" strokeWidth="1.4" opacity={0.2 + i * 0.09} />
            </g>
          ))}
          <path d="M312 190h16l220 90H92z" fill="#1d1b2c" />
          <path d="M314 190L196 280M326 190l118 90" stroke="#ffd9a0" strokeWidth="3.5" opacity=".8" />
          {[196, 204, 215, 230, 251].map((y, i) => (
            <path key={y} d={\`M\${306 - i * i * 6 - i * 8} \${y}h\${28 + i * i * 12 + i * 16}\`} stroke="#6a5061" strokeWidth={2 + i * 1.6} />
          ))}
          <g fill="#12121f">
            <path d="M214 280v-52c0-9 5-15 12-17a11 11 0 1 1 13 0c7 2 12 8 12 17v52z" />
            <path d="M414 280v-46c0-8 5-14 11-16a10 10 0 1 1 12 0c6 2 11 8 11 16v46z" />
          </g>
          <path d="M220 201c0-9 5-14 12-14s13 5 13 14zM419 209c0-8 5-13 12-13s11 5 11 13z" fill="#f2b02c" />
          <path d="M216 236h32M416 242h30" stroke="#f2b02c" strokeWidth="5" />
        </>
      )}
      {kind === 'ribs' && (
        <>
          <rect width="640" height="280" fill="#e9dcc6" />
          <path d="M0 0h640v280H0z" fill="#d8c4a4" opacity=".5" />
          {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={\`M0 \${i * 52 + 22}c160 8 380-10 640 4\`} stroke="#c4a97f" strokeWidth="2" fill="none" opacity=".6" />)}
          <ellipse cx="330" cy="164" rx="218" ry="112" fill="#6f5237" opacity=".3" />
          <path d="M84 128h54v34H84a17 17 0 0 1 0-34zM502 128h54a17 17 0 0 1 0 34h-54z" fill="#1f4a55" />
          <ellipse cx="320" cy="146" rx="206" ry="112" fill="#27596a" />
          <ellipse cx="320" cy="142" rx="184" ry="95" fill="#173943" />
          <ellipse cx="320" cy="146" rx="172" ry="85" fill="#6d2418" />
          <ellipse cx="300" cy="132" rx="130" ry="54" fill="#8d3520" opacity=".7" />
          {[[214, 128, -18], [304, 106, 8], [398, 132, 20], [266, 178, 10], [362, 184, -12]].map(([x, y, a]) => (
            <g key={\`\${x}\`} transform={\`translate(\${x} \${y}) rotate(\${a})\`}>
              <rect x="-46" y="-22" width="92" height="46" rx="19" fill="#4a1a10" />
              <rect x="-42" y="-23" width="84" height="38" rx="16" fill="#8a3f22" />
              <path d="M-30-10c18-8 40-8 58 0M-26 2c16-5 36-5 50 0" stroke="#bd6b3b" strokeWidth="4" strokeLinecap="round" fill="none" />
              <rect x="38" y="-9" width="26" height="15" rx="7" fill="#f3e6cd" />
            </g>
          ))}
          <path d="M330 142c20-18 42-20 62-10-16 14-40 20-62 10zM232 156c-16-16-36-20-56-14 14 16 34 22 56 14z" fill="#64804a" />
          <path d="M330 142c22-4 42-6 62-10M232 156c-20-4-38-8-56-14" stroke="#465f33" strokeWidth="2" />
          <path d="M296 146c22 2 34 12 40 26" stroke="#f0912f" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d="M296 143c22 2 36 12 42 26" stroke="#ffc36c" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      {kind === 'tides' && (
        <>
          <rect width="640" height="280" fill="#efe4cb" />
          <path d="M0 0h640v280H0z" fill="none" stroke="#7a6540" strokeWidth="14" opacity=".25" />
          {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={\`M24 \${46 + i * 32}h592\`} stroke="#b9a273" strokeWidth="1" opacity=".55" />)}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => <path key={i} d={\`M\${46 + i * 50} 24v232\`} stroke="#b9a273" strokeWidth="1" opacity=".4" />)}
          <path d="M24 150c26-92 58-92 84 0s54 74 82 0 58-116 88 0 54 96 82 0 58-84 86 0 54 88 82 0 52-78 88-6v112H24z" fill="#3b7a8c" opacity=".26" />
          <path d="M24 150c26-92 58-92 84 0s54 74 82 0 58-116 88 0 54 96 82 0 58-84 86 0 54 88 82 0 52-78 88-6" fill="none" stroke="#1f5566" strokeWidth="4" />
          {[[66, 80], [234, 66], [402, 84], [572, 92]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" fill="#a3182f" />)}
          <g fill="#4a3c22" fontFamily="Georgia, serif" fontStyle="italic" fontSize="15">
            <text x="78" y="70">11.4 ft</text>
            <text x="246" y="56">12.1 ft</text>
            <text x="414" y="74">11.2 ft</text>
          </g>
          <g transform="translate(556 214)">
            <circle r="34" fill="#f6eedb" stroke="#4a3c22" strokeWidth="1.5" />
            <path d="M0-30L7 0 0 30-7 0z" fill="#4a3c22" />
            <path d="M0-30L7 0H-7z" fill="#a3182f" />
          </g>
          <path d="M96 262l186-34 8 14-184 30z" fill="#d99a2b" />
          <path d="M282 228l26 2-18 12z" fill="#f3dcb0" />
          <path d="M300 229l8 1-6 4z" fill="#26221a" />
        </>
      )}
      {kind === 'ballpark' && (
        <>
          <defs>
            <linearGradient id="nd-b" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0f1838" />
              <stop offset="1" stopColor="#40507f" />
            </linearGradient>
          </defs>
          <rect width="640" height="280" fill="url(#nd-b)" />
          {[90, 236, 404, 550].map(x => (
            <g key={x}>
              <path d={\`M\${x} 52v110\`} stroke="#0b112a" strokeWidth="6" />
              <path d={\`M\${x - 110} 190L\${x - 26} 50h52l84 140z\`} fill="#dfe9ff" opacity=".1" />
              <rect x={x - 28} y="30" width="56" height="26" rx="3" fill="#0b112a" />
              {[0, 1, 2, 3].map(i => <circle key={i} cx={x - 19 + i * 12.6} cy="43" r="5" fill="#fff8dc" />)}
            </g>
          ))}
          <path d="M0 150c200-34 440-34 640 0v40H0z" fill="#1b2750" />
          {Array.from({length: 74}, (_, i) => <circle key={i} cx={8 + i * 8.6} cy={150 - Math.sin((i / 73) * Math.PI) * 18 + (i % 3) * 8} r="3" fill={['#e8b36a', '#d8dff2', '#c24a4a', '#7f93c9'][(i * 7) % 4]} opacity=".85" />)}
          <path d="M0 184c200-26 440-26 640 0v96H0z" fill="#2f7a4d" />
          <path d="M0 220c200-26 440-26 640 0v22c-200-24-440-24-640 0z" fill="#37895a" />
          <path d="M320 188l118 56-118 60-118-60z" fill="#c98d56" />
          <path d="M320 206l74 38-74 36-74-36z" fill="#37895a" />
          <path d="M320 182l8 5-8 5-8-5zM430 240l9 5-9 5-9-5zM210 240l9 5-9 5-9-5z" fill="#fff" />
          <path d="M320 187l330 170M320 187L-10 357" stroke="#fff" strokeWidth="0" />
          <path d={Array.from({length: 60}, (_, i) => \`M\${(i * 73) % 640} \${(i * 41) % 260}l-5 17\`).join('')} stroke="#cddcf5" strokeWidth="1.4" opacity=".5" />
        </>
      )}
    </svg>
  );
}

function BrandMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="26" height="26" rx="7" fill="#a3182f" />
      <path d="M4.500 15.500h9.500c4.200 0 6.300-2 6.300-4.600 0-2.300-1.600-3.900-3.700-3.900-2.400 0-3.900 1.900-3.900 4.700 0 4 2.500 6.900 7.300 7.800" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" />
    </svg>
  );
}

/** Four rising bars, filled to the level. */
function TierGlyph({tier}: {tier: Tier}) {
  return (
    <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
      {[1, 2, 3, 4].map(i => (
        <rect key={i} x={(i - 1) * 5.6 + 0.5} y={14 - i * 3.200} width="4" height={i * 3.200 + 3} rx="1.300" fill={i <= tier ? 'var(--nd-brand)' : 'var(--color-border-emphasized)'} />
      ))}
    </svg>
  );
}

// ============= ARTICLE =============

function Redline({runs}: {runs: Run[]}) {
  return runs.map((r, i) => (
    <span key={i}>
      {i > 0 && ' '}
      {r.kind === 'out' ? <del {...stylex.props(s.out)}>{r.text}</del> : r.kind === 'in' ? <ins {...stylex.props(s.in)}>{r.text}</ins> : r.text}
    </span>
  ));
}

function ChangeText({change, index, work, view, isOn, onPick}: {
  change: Change;
  index: number;
  work: Work;
  view: ViewId;
  isOn: boolean;
  onPick: () => void;
}) {
  const decision = work.decided[change.id];
  const now = work.text[change.id];
  if (view === 'before') return <>{change.was}</>;
  if (view === 'after') return <>{decision === 'keep' ? change.was : now}</>;
  const isShort = change.was.length + now.length <= 22;
  const state = decision === 'open' ? 'undecided' : decision === 'fix' ? 'accepted' : 'left as is';
  return (
    <span
      role="button"
      tabIndex={0}
      data-change={change.id}
      aria-pressed={isOn}
      aria-label={\`Change \${index + 1}, \${state}: \${change.was}, becomes \${now}\`}
      onClick={onPick}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPick();
        }
      }}
      {...stylex.props(s.change, isShort && s.changeShort, decision === 'keep' && s.changeKept, isOn && s.changeOn)}>
      {decision === 'open' && (
        <>
          <span {...stylex.props(s.number)}>{index + 1}</span>
          {'\\u2060'}
        </>
      )}
      {decision === 'keep' ? change.was : <Redline runs={compare(change.was, now)} />}
    </span>
  );
}

function DecideCard({change, work, onText, onDecide}: {
  change: Change;
  work: Work;
  onText: (text: string) => void;
  onDecide: (decision: Decision) => void;
}) {
  const decision = work.decided[change.id];
  const text = work.text[change.id];
  const isEmpty = text.trim() === '' || text.trim() === change.was;
  return (
    <div role="group" aria-label={\`Decide on \${change.was}\`} {...stylex.props(s.decide)}>
      <p {...stylex.props(s.why)}>
        {change.why} <span {...stylex.props(s.quiet)}>{change.source}</span>
      </p>
      <TextInput label="Change to" value={text} onChange={v => onText(v)} isDisabled={work.isPublished || decision === 'keep'} />
      <div {...stylex.props(s.decideEnd)}>
        {work.isPublished ? (
          <span {...stylex.props(s.approved)}><Icon icon={CheckIcon} size="sm" color="inherit" />Published</span>
        ) : decision === 'open' ? (
          <>
            <Button label="Accept change" variant="primary" isDisabled={isEmpty} onClick={() => onDecide('fix')} />
            <Button label="Leave as is" variant="secondary" onClick={() => onDecide('keep')} />
          </>
        ) : (
          <>
            <span {...stylex.props(s.approved)} style={decision === 'keep' ? {color: 'var(--color-text-secondary)'} : undefined}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
              {decision === 'fix' ? 'Accepted' : 'Left as is'}
            </span>
            <span {...stylex.props(s.gap)} />
            <Button label="Decide again" variant="ghost" size="sm" onClick={() => onDecide('open')} />
          </>
        )}
      </div>
    </div>
  );
}

// ============= PAGE =============

type Role = TierInfo['approvers'][number];

export default function NewsroomCorrectionDeskPage() {
  const [works, setWorks] = useState<Record<string, Work>>(() => Object.fromEntries(STORIES.map(st => [st.id, startWork(st)])));
  const [storyId, setStoryId] = useState('transit');
  const [picked, setPicked] = useState<string | null>('c1');
  const [view, setView] = useState<ViewId>('changes');
  const article = useRef<HTMLDivElement>(null);
  const isSmall = useMediaQuery('(max-width: 1179px)');
  const isPhone = useMediaQuery('(max-width: 759px)');
  const toast = useToast();

  const story = STORIES.find(st => st.id === storyId) as Story;
  const work = works[storyId];
  const suggested = suggestTier(story, work);
  const tier = work.tier ?? suggested;
  const info = tierInfo(tier);
  const written = useMemo(() => writeNote(story, work, tier), [story, work, tier]);
  const note = work.note ?? written;
  const undecided = story.changes.filter(c => work.decided[c.id] === 'open');
  const missing = info.approvers.filter(r => !work.approved.includes(r));
  const hasFix = story.changes.some(c => work.decided[c.id] === 'fix');
  const isReady = undecided.length === 0 && missing.length === 0 && hasFix && (tier === 1 || note.trim() !== '');

  const people: Record<Role, {name: string; role: string}> = {
    reporter: {name: story.reporter, role: 'Reporter'},
    editor: {name: story.editor, role: \`\${story.section} editor\`},
    standards: {name: 'Helen Park', role: 'Standards editor'},
    legal: {name: 'Samir Haddad', role: 'Newsroom counsel'},
    top: {name: 'Grace Tolliver', role: 'Executive editor'},
  };

  /** Any edit to what readers will see clears approvals already given. */
  const edit = (change: Partial<Work>) => {
    const clears = work.approved.length > 0;
    setWorks({...works, [storyId]: {...work, ...change, approved: []}});
    if (clears) toast({body: 'The text changed, so approvals were cleared.', uniqueID: 'cleared'});
  };
  const decide = (id: string, decision: Decision) => {
    const decided = {...work.decided, [id]: decision};
    edit({decided});
    if (decision !== 'open') {
      const at = story.changes.findIndex(c => c.id === id);
      const next = [...story.changes.slice(at + 1), ...story.changes.slice(0, at)].find(c => decided[c.id] === 'open');
      if (next != null) setPicked(next.id);
    }
  };
  const openStory = (id: string) => {
    const next = STORIES.find(st => st.id === id) as Story;
    setStoryId(id);
    setView('changes');
    setPicked(works[id].isPublished ? null : (next.changes.find(c => works[id].decided[c.id] === 'open')?.id ?? next.changes[0].id));
    article.current?.scrollTo({top: 0});
  };
  const step = (by: number) => {
    setView('changes');
    const at = story.changes.findIndex(c => c.id === picked);
    const n = story.changes.length;
    setPicked(story.changes[at === -1 ? 0 : (at + by + n) % n].id);
  };
  const publish = () => {
    setWorks({...works, [storyId]: {...work, note: tier === 1 ? null : note, tier, isPublished: true}});
    setPicked(null);
    setView('after');
    const also = work.outlets.length;
    toast({body: \`\${tier === 1 ? 'Fix' : info.name} published\${also > 0 ? \`, with \${also} more \${also === 1 ? 'place' : 'places'} to follow\` : ''}\`, uniqueID: 'publish'});
  };

  // Keep the chosen change in view.
  const last = useRef(\`\${storyId}/\${picked}\`);
  useEffect(() => {
    const now = \`\${storyId}/\${picked}\`;
    const isSameStory = last.current.startsWith(\`\${storyId}/\`);
    if (last.current === now) return;
    last.current = now;
    if (!isSameStory) return;
    article.current?.querySelector(\`[data-change="\${picked}"]\`)?.scrollIntoView({block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }, [picked, storyId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [role="radiogroup"], [role="listbox"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'j') step(1);
      if (key === 'k') step(-1);
      if (picked == null || work.isPublished) return;
      if (key === 'y') decide(picked, 'fix');
      if (key === 'n') decide(picked, 'keep');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const status = (st: Story): {text: string; tone: 'open' | 'good' | 'quiet'} => {
    const w = works[st.id];
    if (w.isPublished) return {text: 'Published', tone: 'good'};
    const left = st.changes.filter(c => w.decided[c.id] === 'open').length;
    if (left > 0) return {text: \`\${left} to decide\`, tone: 'open'};
    const need = tierInfo(w.tier ?? suggestTier(st, w)).approvers.filter(r => !w.approved.includes(r)).length;
    return need > 0 ? {text: 'Needs approval', tone: 'open'} : {text: 'Ready', tone: 'good'};
  };
  const waiting = STORIES.filter(st => !works[st.id].isPublished);
  const done = STORIES.filter(st => works[st.id].isPublished);
  const storyList = (list: Story[]) =>
    list.map(st => {
      const state = status(st);
      return (
        <button key={st.id} type="button" aria-current={st.id === storyId ? 'true' : undefined} onClick={() => openStory(st.id)} {...stylex.props(s.story, st.id === storyId && s.storyOn)}>
          <span {...stylex.props(s.storyTitle)}>{st.headline}</span>
          <span {...stylex.props(s.storyFoot)}>
            <span {...stylex.props(s.quiet)}>{st.reported}</span>
            <span {...stylex.props(s.quiet, s.nowrap, state.tone === 'open' && s.open, state.tone === 'good' && s.good)}>{state.text}</span>
          </span>
        </button>
      );
    });

  const noteBlock = view !== 'before' && tier > 1 && note.trim() !== '' && (
    <aside aria-label={info.label} {...stylex.props(s.noteBox)}>
      <span {...stylex.props(s.noteLabel)}>{info.label}, {TODAY}:</span> {note}
    </aside>
  );

  const panel = (
    <div {...stylex.props(s.panel)}>
      <section aria-label="How serious">
        <h2 {...stylex.props(s.h2)}>How serious is it?</h2>
        <div role="radiogroup" aria-label="How serious" {...stylex.props(s.tiers)}>
          {TIERS.map(t => (
            <button key={t.tier} type="button" role="radio" aria-checked={t.tier === tier} disabled={work.isPublished} onClick={() => edit({tier: t.tier === suggested ? null : t.tier})} {...stylex.props(s.tier, t.tier === tier && s.tierOn)}>
              <TierGlyph tier={t.tier} />
              <span>
                <span {...stylex.props(s.strong)}>{t.name}</span>
                <span {...stylex.props(s.small)}>{t.tier === tier ? t.where : t.when}</span>
              </span>
              {t.tier === suggested && !work.isPublished && <span {...stylex.props(s.quiet)}>Suggested</span>}
            </button>
          ))}
        </div>
      </section>

      {tier > 1 && (
        <section aria-label="Note to readers">
          <div {...stylex.props(s.h2Row)}>
            <h2 {...stylex.props(s.h2)}>Note to readers</h2>
            {work.note != null && !work.isPublished && <Button label="Write it for me" variant="ghost" size="sm" onClick={() => edit({note: null})} />}
          </div>
          <TextArea label="Note to readers" isLabelHidden rows={6} value={note} isReadOnly={work.isPublished} placeholder="Accept a change and the note writes itself." onChange={v => edit({note: v})} />
        </section>
      )}

      {story.outlets.length > 0 && (
        <section aria-label="Also correct">
          <h2 {...stylex.props(s.h2)}>It also ran here</h2>
          <div {...stylex.props(s.outlets)}>
            {story.outlets.map(o => (
              <CheckboxInput
                key={o.id}
                label={o.name}
                description={o.plan}
                value={work.outlets.includes(o.id)}
                isDisabled={work.isPublished}
                onChange={v => setWorks({...works, [storyId]: {...work, outlets: v ? [...work.outlets, o.id] : work.outlets.filter(x => x !== o.id)}})}
              />
            ))}
          </div>
        </section>
      )}

      <section aria-label="Approvals">
        <h2 {...stylex.props(s.h2)}>Approvals</h2>
        <div {...stylex.props(s.people)}>
          {info.approvers.map(r => {
            const hasApproved = work.approved.includes(r);
            return (
              <div key={r} {...stylex.props(s.person)}>
                <Avatar name={people[r].name} size={32} />
                <span>
                  <span {...stylex.props(s.strong)}>{people[r].name}</span>
                  <span {...stylex.props(s.small)}>{people[r].role}</span>
                </span>
                {hasApproved ? (
                  <span {...stylex.props(s.approved)}><Icon icon={CheckIcon} size="sm" color="inherit" />Approved</span>
                ) : (
                  <Button
                    label="Approve"
                    size="sm"
                    variant="secondary"
                    isDisabled={undecided.length > 0 || work.isPublished}
                    tooltip={undecided.length > 0 ? 'Decide on every change first' : undefined}
                    onClick={() => setWorks({...works, [storyId]: {...work, approved: [...work.approved, r]}})}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );

  const at = story.changes.findIndex(c => c.id === picked);
  const blocker = work.isPublished
    ? ''
    : undecided.length > 0
      ? \`\${undecided.length} \${undecided.length === 1 ? 'change' : 'changes'} to decide\`
      : !hasFix
        ? 'Nothing to correct'
        : missing.length > 0
          ? \`\${missing.length} \${missing.length === 1 ? 'approval' : 'approvals'} to go\`
          : '';
  let count = -1;

  return (
    <Layout
      height="fill"
      style={{...COLORS, height: '100dvh'}}
      header={
        <LayoutHeader hasDivider padding={0}>
          <div {...stylex.props(s.head)}>
            <BrandMark />
            <Heading level={1} style={{fontSize: 15, lineHeight: '20px', whiteSpace: 'nowrap'}}>Corrections</Heading>
            <span {...stylex.props(s.quiet, s.wide, s.nowrap)}>The Calder Ledger</span>
            <span {...stylex.props(s.gap)} />
            {!isPhone && blocker !== '' && <span {...stylex.props(s.quiet, s.nowrap)}>{blocker}</span>}
            <Button
              label={work.isPublished ? 'Published' : isPhone || tier === 1 ? 'Publish' : \`Publish \${info.name === 'Editor\\u2019s note' ? 'editor\\u2019s note' : info.name.toLowerCase()}\`}
              variant={work.isPublished ? 'secondary' : 'primary'}
              isDisabled={!isReady || work.isPublished}
              icon={work.isPublished ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
              onClick={publish}
            />
          </div>
        </LayoutHeader>
      }
      start={isSmall ? undefined : (
        <LayoutPanel width={276} padding={0} hasDivider label="Stories">
          <div {...stylex.props(s.stories)}>
            {waiting.length > 0 && <h2 {...stylex.props(s.groupName)}>Waiting</h2>}
            {storyList(waiting)}
            {done.length > 0 && <h2 {...stylex.props(s.groupName)}>Published</h2>}
            {storyList(done)}
          </div>
        </LayoutPanel>
      )}
      content={
        <LayoutContent padding={0} isScrollable={isPhone}>
          <div {...stylex.props(s.desk)}>
            <div {...stylex.props(s.bar)}>
              {isSmall && (
                <span {...stylex.props(s.picker)}>
                  <Selector label="Story" isLabelHidden options={STORIES.map(st => ({value: st.id, label: \`\${st.section}: \${st.headline}\`}))} value={storyId} onChange={openStory} />
                </span>
              )}
              <SegmentedControl label="View" size="sm" value={view} onChange={v => setView(v as ViewId)}>
                <SegmentedControlItem value="changes" label="Changes" />
                <SegmentedControlItem value="before" label={isSmall ? 'Before' : 'As published'} />
                <SegmentedControlItem value="after" label={isSmall ? 'After' : 'Corrected'} />
              </SegmentedControl>
              <span {...stylex.props(s.gap)} />
              <span {...stylex.props(s.stepper)}>
                <span {...stylex.props(s.quiet, s.nowrap)} style={{fontVariantNumeric: 'tabular-nums', marginInlineEnd: 4}}>
                  {at === -1 ? \`\${story.changes.length} \${story.changes.length === 1 ? 'change' : 'changes'}\` : \`\${at + 1} of \${story.changes.length}\`}
                </span>
                <IconButton label="Previous change" tooltip="Previous change (K)" size="sm" variant="ghost" icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => step(-1)} />
                <IconButton label="Next change" tooltip="Next change (J)" size="sm" variant="ghost" icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => step(1)} />
              </span>
            </div>
            <div ref={article} {...stylex.props(s.scroll)}>
              <article {...stylex.props(s.article)}>
                <div {...stylex.props(s.section)}>{story.section}</div>
                <h2 {...stylex.props(s.headline)}>{story.headline}</h2>
                <p {...stylex.props(s.dek)}>{story.dek}</p>
                <div {...stylex.props(s.byline)}>
                  <span style={{fontWeight: 600}}>{story.byline}</span>
                  <span {...stylex.props(s.quiet)}>Published {story.published}{view !== 'before' && work.isPublished ? \`. Updated \${TODAY}\` : ''}</span>
                </div>
                {tier === 4 && noteBlock}
                <Art kind={story.art} />
                <p {...stylex.props(s.credit)}>{story.credit}</p>
                {story.body.map((para, i) => {
                  const inside: ReactNode[] = [];
                  let card: Change | undefined;
                  for (const piece of para) {
                    if (typeof piece === 'string') {
                      inside.push(piece);
                      continue;
                    }
                    const change = story.changes.find(c => c.id === piece.change) as Change;
                    count += 1;
                    if (change.id === picked) card = change;
                    inside.push(
                      <ChangeText key={change.id} change={change} index={count} work={work} view={view} isOn={change.id === picked} onPick={() => setPicked(change.id === picked ? null : change.id)} />,
                    );
                  }
                  return (
                    <div key={i}>
                      <p {...stylex.props(s.para)}>{inside}</p>
                      {card != null && view === 'changes' && (
                        <DecideCard
                          key={card.id}
                          change={card}
                          work={work}
                          onText={text => edit({text: {...work.text, [picked as string]: text}})}
                          onDecide={d => decide(picked as string, d)}
                        />
                      )}
                    </div>
                  );
                })}
                {tier !== 4 && noteBlock}
              </article>
            </div>
          </div>
          {isPhone && panel}
        </LayoutContent>
      }
      end={isPhone ? undefined : (
        <LayoutPanel width={isSmall ? 320 : 360} padding={0} hasDivider label="Correction">
          {panel}
        </LayoutPanel>
      )}
    />
  );
}
`;export{e as default};