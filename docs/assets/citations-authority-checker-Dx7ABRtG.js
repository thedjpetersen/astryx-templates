var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Citation & Authority Checker. Every case a memo relies on, sorted by how
 * much trouble it is in. Opening one shows whether the quote is right, how
 * later courts treated it, and what to cite instead.
 *
 * Frame: LayoutHeader (mark, memo, sign-off) | LayoutPanel start 400: the
 * cases in three groups | LayoutContent: one case in a 760px column.
 *
 * The quote check is a word comparison between memo and opinion, so the marks
 * are always true to the two texts. Replacing a case, correcting a quote and
 * reading a case each move it between groups and update the sign-off.
 *
 * Responsive contract:
 * - >=960px: list and case side by side.
 * - <960px: the list fills the page and a case opens over it with a way back.
 * - <640px: the two quotes stack, and each substitute gets a full-width button.
 *
 * Fixture policy: every case, court record and quote is invented.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowLeftIcon, CheckIcon, SearchIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type Standing = 'overruled' | 'missing' | 'caution' | 'good';
type Lane = 'followed' | 'questioned' | 'overruled';

interface Later {
  year: number;
  lane: Lane;
  name: string;
  court: string;
  says: string;
}

interface Substitute {
  name: string;
  cite: string;
  page: number;
  quote: string;
  why: string;
}

interface Case {
  id: string;
  name: string;
  cite: string;
  year: number;
  /** Page of the opinion, and page of the memo that cites it. */
  page: number;
  memoPage: number;
  standing: Standing;
  verdict: string;
  memo: string;
  opinion: string | null;
  reader: string | null;
  later: Later[];
  substitutes?: Substitute[];
}

const F: Lane = 'followed';
const Q: Lane = 'questioned';
const O: Lane = 'overruled';
const at = (year: number, lane: Lane, name: string, court: string, says: string): Later => ({year, lane, name, court, says});

const LAST_YEAR = 2026;

const CASES: Case[] = [
  {
    id: 'ostrower',
    name: 'Ostrower v. Linden Gate Ventures',
    cite: '118 A.3d 641 (Del. Ch. 2015)',
    year: 2015,
    page: 652,
    memoPage: 7,
    standing: 'overruled',
    verdict: 'Overruled in part. Since 2023 a holder who never signed the voting agreement is not bound by it.',
    memo: 'A drag-along right binds every preferred holder, whether or not that holder signed the voting agreement.',
    opinion: 'A drag-along right binds every preferred holder who took shares with notice, whether or not that holder signed the voting agreement.',
    reader: 'Ruth Vega',
    later: [
      at(2016, F, 'Bellamy Partners v. Oakes', 'Del. Ch.', 'Applies the rule to a holder who had read the charter.'),
      at(2017, F, 'Corran Holdings v. Dace', 'D. Del.', 'Adopts the rule without discussion.'),
      at(2019, Q, 'In re Pell Street Investors', 'Del. Ch.', 'Doubts that notice alone can replace a signature.'),
      at(2021, Q, 'Marchetti v. Lowe Capital', 'Del. Ch.', 'Limits the rule to holders who took part in the vote.'),
      at(2023, O, 'Sable Crest v. Wynn Robotics', 'Del.', 'A holder who did not sign is bound only if the charter itself says so.'),
      at(2024, O, 'Danforth Equity v. Corvid Analytics', 'Del. Ch.', 'Treats Ostrower as no longer good law for holders who did not sign.'),
    ],
    substitutes: [
      {
        name: 'Danforth Equity v. Corvid Analytics',
        cite: '249 A.3d 118 (Del. Ch. 2024)',
        page: 127,
        quote: 'A holder who did not sign is bound where the charter itself carries the drag-along right.',
        why: 'Newest case on point, and Kestrel’s charter does carry the right.',
      },
      {
        name: 'Averton Partners v. Sable Ridge',
        cite: '231 A.3d 402 (Del. Ch. 2022)',
        page: 414,
        quote: 'Consent to the charter amendment stands in place of a signature.',
        why: 'Older, but the facts are closer to a Series C.',
      },
    ],
  },
  {
    id: 'renwick',
    name: 'Renwick Data Group v. Talvace',
    cite: '388 F. Supp. 3d 512 (S.D.N.Y. 2020)',
    year: 2020,
    page: 520,
    memoPage: 11,
    standing: 'missing',
    verdict: 'The case is real, but these words are not in it. The draft made up the quote.',
    memo: 'Notice of a forced sale must give holders who did not sign a fair chance to object.',
    opinion: null,
    reader: null,
    later: [
      at(2021, F, 'Ives v. Tarn Software', 'S.D.N.Y.', 'Cited for how notice is served, not for what it must say.'),
      at(2023, F, 'Holt Street v. Baird', 'S.D.N.Y.', 'Cited for how notice is served.'),
    ],
    substitutes: [
      {
        name: 'Lindqvist v. Harbor Series Fund',
        cite: '402 F. Supp. 3d 88 (S.D.N.Y. 2021)',
        page: 95,
        quote: 'Holders must be told of the sale early enough to seek relief before it closes.',
        why: 'Makes the same point in words that are really there.',
      },
    ],
  },
  {
    id: 'ferris',
    name: 'Ferris Lane Capital v. Quen Dynamics',
    cite: '529 F.3d 77 (2d Cir. 2021)',
    year: 2021,
    page: 85,
    memoPage: 9,
    standing: 'caution',
    verdict: 'Still good law, but it applies New York law. A Delaware court may be persuaded by it and is not bound.',
    memo: 'The consent rights of junior preferred holders survive a merger unless they are expressly waived.',
    opinion: 'The consent rights of junior preferred holders survive a merger unless they are expressly waived.',
    reader: null,
    later: [
      at(2022, F, 'Osgood v. Pine Hill', 'S.D.N.Y.', 'Applies the rule to a second merger.'),
      at(2023, Q, 'Trask v. Vellum Bio', 'Del. Ch.', 'Declines to follow it for a Delaware charter.'),
      at(2025, Q, 'In re Ansel Media', 'Del. Ch.', 'Calls it helpful and nothing more.'),
      at(2025, F, 'Rowe v. Castel', '2d Cir.', 'Confirms the rule for New York charters.'),
    ],
  },
  {
    id: 'marden',
    name: 'Marden v. Copley Square Ventures',
    cite: '97 N.E.3d 1044 (Mass. App. Ct. 2022)',
    year: 2022,
    page: 1051,
    memoPage: 12,
    standing: 'caution',
    verdict: 'The memo leaves out a condition that the court attached to its rule.',
    memo: 'A minority holder who accepts the benefits of a financing may not later contest its sale terms.',
    opinion: 'A minority holder who knowingly accepts the benefits of a financing may not later contest its sale terms.',
    reader: null,
    later: [
      at(2023, F, 'Abel v. Tern Works', 'Mass. App. Ct.', 'Applies the rule where the holder had counsel.'),
      at(2024, Q, 'Dunmore v. Cask', 'Mass.', 'Asks for proof that the holder knew the sale terms.'),
      at(2026, F, 'Yates v. Orchard Row', 'Mass. App. Ct.', 'Follows it, and stresses “knowingly”.'),
    ],
  },
  {
    id: 'novastra',
    name: 'In re Novastra Group',
    cite: '188 A.3d 954 (Del. 2020)',
    year: 2020,
    page: 963,
    memoPage: 8,
    standing: 'caution',
    verdict: 'Two later courts narrowed it to buyers and sellers of equal strength.',
    memo: 'Courts will not add sale protections that the parties chose not to bargain for.',
    opinion: 'Courts will not add sale protections that the parties chose not to bargain for.',
    reader: 'Priya Khanna',
    later: [
      at(2021, F, 'Kern v. Aldous', 'Del. Ch.', 'Applies it to a negotiated merger.'),
      at(2022, F, 'Sato v. Brightwell', 'Del. Ch.', 'Applies it to a stock sale.'),
      at(2024, Q, 'Orr v. Magpie Labs', 'Del. Ch.', 'Refuses to apply it where one side had no lawyer.'),
      at(2025, Q, 'Finch v. Corda', 'Del.', 'Agrees, for founders of small companies.'),
    ],
  },
  {
    id: 'quillan',
    name: 'In re Quillan Holdings',
    cite: '176 A.3d 331 (Del. 2018)',
    year: 2018,
    page: 340,
    memoPage: 3,
    standing: 'good',
    verdict: 'Good law. No court has questioned it.',
    memo: 'The rights of preferred holders are contractual, and are read like any other contract.',
    opinion: 'The rights of preferred holders are contractual, and are read like any other contract.',
    reader: 'Priya Khanna',
    later: [
      at(2019, F, 'Beacon Hollow v. Tessler', 'Del.', 'Quotes the rule in full.'),
      at(2020, F, 'Ames v. Fairlead', 'Del. Ch.', 'Applies it to a dividend right.'),
      at(2022, F, 'Averton Partners v. Sable Ridge', 'Del. Ch.', 'Applies it to a drag-along right.'),
      at(2024, F, 'Danforth Equity v. Corvid Analytics', 'Del. Ch.', 'Starts from this rule.'),
      at(2026, F, 'Pryce v. Halyard', 'Del.', 'Calls the rule settled.'),
    ],
  },
  {
    id: 'beacon',
    name: 'Beacon Hollow v. Tessler Automation',
    cite: '194 A.3d 733 (Del. 2019)',
    year: 2019,
    page: 741,
    memoPage: 4,
    standing: 'good',
    verdict: 'Good law. No court has questioned it.',
    memo: 'A charter is a contract between a company and its stockholders.',
    opinion: 'A charter is a contract between a company and its stockholders.',
    reader: 'Priya Khanna',
    later: [
      at(2020, F, 'Ames v. Fairlead', 'Del. Ch.', 'Quotes the rule.'),
      at(2023, F, 'Sable Crest v. Wynn Robotics', 'Del.', 'Relies on it to overrule Ostrower.'),
      at(2025, F, 'Finch v. Corda', 'Del.', 'Quotes the rule.'),
    ],
  },
  {
    id: 'hollis',
    name: 'Hollis v. Merton Industries',
    cite: '512 F.3d 204 (2d Cir. 2019)',
    year: 2019,
    page: 211,
    memoPage: 4,
    standing: 'good',
    verdict: 'Good law. Three circuits have followed it.',
    memo: 'A right to force a sale is read narrowly against the party that claims it.',
    opinion: 'A right to force a sale is read narrowly against the party that claims it.',
    reader: 'Ruth Vega',
    later: [
      at(2020, F, 'Garrow v. Stiles', '3d Cir.', 'Adopts the rule.'),
      at(2022, F, 'Nolan v. Two Rivers', '9th Cir.', 'Adopts the rule.'),
      at(2024, F, 'Rowe v. Castel', '2d Cir.', 'Confirms it.'),
    ],
  },
  {
    id: 'calder',
    name: 'Calder Point Capital v. Ostrand Systems',
    cite: '214 A.3d 887 (Del. Ch. 2021)',
    year: 2021,
    page: 894,
    memoPage: 6,
    standing: 'good',
    verdict: 'Good law. No court has questioned it.',
    memo: 'The right may be enforced where the holder agreed to it through a charter amendment.',
    opinion: 'The right may be enforced where the holder agreed to it through a charter amendment.',
    reader: 'Ruth Vega',
    later: [
      at(2022, F, 'Averton Partners v. Sable Ridge', 'Del. Ch.', 'Extends it to later series.'),
      at(2023, F, 'Sable Crest v. Wynn Robotics', 'Del.', 'Approves it by name.'),
    ],
  },
  {
    id: 'tolland',
    name: 'Tolland Manufacturing v. Breckell',
    cite: '402 F. Supp. 3d 118 (D. Del. 2021)',
    year: 2021,
    page: 131,
    memoPage: 8,
    standing: 'good',
    verdict: 'Good law. No court has questioned it.',
    memo: 'Limits on transfer that are written into a charter are enforced as they are written.',
    opinion: 'Limits on transfer that are written into a charter are enforced as they are written.',
    reader: 'Ruth Vega',
    later: [
      at(2023, F, 'Quist v. Amber Lane', 'D. Del.', 'Applies it to a right of first refusal.'),
      at(2025, F, 'Moss v. Keel', '3d Cir.', 'Affirms the rule.'),
    ],
  },
  {
    id: 'halloran',
    name: 'Halloran v. Westbeck Instrument',
    cite: '141 N.E.3d 220 (Mass. 2021)',
    year: 2021,
    page: 229,
    memoPage: 12,
    standing: 'good',
    verdict: 'Good law. It also supports the word missing from the Marden quote.',
    memo: 'Accepting a benefit counts only if the holder knew the terms that came with it.',
    opinion: 'Accepting a benefit counts only if the holder knew the terms that came with it.',
    reader: null,
    later: [
      at(2022, F, 'Marden v. Copley Square Ventures', 'Mass. App. Ct.', 'Relies on it for “knowingly”.'),
      at(2024, F, 'Dunmore v. Cask', 'Mass.', 'Restates the rule.'),
    ],
  },
];

const GROUPS: {title: string; standings: Standing[]}[] = [
  {title: 'Fix before filing', standings: ['overruled', 'missing']},
  {title: 'Use with care', standings: ['caution']},
  {title: 'Good law', standings: ['good']},
];
const STANDING_NAME: Record<Standing, string> = {
  overruled: 'Overruled',
  missing: 'Quote not found',
  caution: 'Caution',
  good: 'Good law',
};
const LANES: {id: Lane; name: string}[] = [
  {id: 'followed', name: 'Followed'},
  {id: 'questioned', name: 'Questioned'},
  {id: 'overruled', name: 'Overruled'},
];

// ============= MODEL =============

interface Work {
  /** Case id to the index of the substitute now in its place. */
  replaced: Record<string, number>;
  corrected: string[];
  read: string[];
}

interface Shown {
  name: string;
  cite: string;
  page: number;
  standing: Standing;
  memo: string;
}

/** The case as the memo cites it now, after any change made here. */
function shownOf(item: Case, work: Work): Shown {
  const substitute = item.substitutes?.[work.replaced[item.id] ?? -1];
  if (substitute) return {name: substitute.name, cite: substitute.cite, page: substitute.page, standing: 'good', memo: substitute.quote};
  const isCorrected = work.corrected.includes(item.id) && item.opinion !== null;
  return {name: item.name, cite: item.cite, page: item.page, standing: isCorrected ? 'good' : item.standing, memo: isCorrected && item.opinion ? item.opinion : item.memo};
}
/** A replacement is a new case, so whoever read the old one does not count. */
const readKey = (item: Case, work: Work) => (work.replaced[item.id] === undefined ? item.id : \`\${item.id}/\${work.replaced[item.id]}\`);
const readerOf = (item: Case, work: Work) =>
  work.read.includes(readKey(item, work)) ? 'you' : work.replaced[item.id] === undefined ? item.reader : null;
const isRead = (item: Case, work: Work) => readerOf(item, work) !== null;

/** Marks the words in \`text\` that \`other\` does not have, in order. */
function wordsMissingFrom(text: string, other: string): {word: string; isExtra: boolean}[] {
  const plain = (word: string) => word.replace(/[.,;]$/, '');
  const words = text.split(' ');
  const a = words.map(plain);
  const b = other.split(' ').map(plain);
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: {word: string; isExtra: boolean}[] = [];
  /** Neighbors of the same kind join, so a missing phrase is one mark. */
  const push = (word: string, isExtra: boolean) => {
    const last = out[out.length - 1];
    if (last && last.isExtra === isExtra) last.word += \` \${word}\`;
    else out.push({word, isExtra});
  };
  let i = 0;
  let j = 0;
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) {
      push(words[i++], false);
      j++;
    } else if (j < b.length && table[i][j + 1] >= table[i + 1][j]) j++;
    else push(words[i++], true);
  }
  return out;
}

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282C)',
  '--color-text-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--color-icon-accent': 'light-dark(#0E5A63, #8AD3D8)',
  '--cw-soft': 'light-dark(#DFECEF, #1D3235)',
  '--cw-good': 'light-dark(#13804A, #6FD39B)',
  '--cw-good-bg': 'light-dark(#E2F5EA, #17301F)',
  '--cw-care': 'light-dark(#B06A00, #F0BE5E)',
  '--cw-care-bg': 'light-dark(#FDF1D8, #382C14)',
  '--cw-bad': 'light-dark(#B42339, #FF97A5)',
  '--cw-bad-bg': 'light-dark(#FCE7EA, #3D2025)',
  '--cw-on-sign': 'light-dark(#FFFFFF, #16181A)',
  '--cw-mark': 'light-dark(#FFE08A, #6B5414)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-body)',
  },
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  // ---- header ----
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 36},
  mark: {width: 30, height: 30, flexShrink: 0},
  title: {flex: 1, minWidth: 0},
  titleName: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  titleNote: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  remaining: {display: {default: 'block', [PHONE]: 'none'}, fontVariantNumeric: 'tabular-nums'},
  approved: {display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--cw-good)'},
  // ---- list ----
  list: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlock: 'var(--spacing-4)', paddingInline: 'var(--spacing-3)'},
  search: {paddingInline: 'var(--spacing-1)'},
  groupTitle: {display: 'flex', justifyContent: 'space-between', margin: 0, marginBlockEnd: 'var(--spacing-1)', paddingInline: 'var(--spacing-3)', fontSize: 14, lineHeight: '24px', fontWeight: 600},
  count: {fontWeight: 400, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  row: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    minHeight: 56,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  rowOn: {backgroundColor: 'var(--cw-soft)'},
  rowText: {display: 'grid', minWidth: 0},
  caseName: {fontFamily: SERIF, fontStyle: 'italic', fontSize: 16, lineHeight: '22px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  unread: {width: 8, height: 8, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)'},
  sign: {width: 22, height: 22, display: 'block', flexShrink: 0},
  signLarge: {width: 32, height: 32},
  // ---- case ----
  scroller: {height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', backgroundColor: 'var(--color-background-surface)'},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 'var(--spacing-7)', [PHONE]: 'var(--spacing-6)'},
    maxWidth: 824,
    marginInline: 'auto',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingBlock: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-5)'},
  },
  back: {marginInlineStart: 'calc(-1 * var(--spacing-2))', marginBlockEnd: 'calc(-1 * var(--spacing-3))'},
  caseTop: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 'var(--spacing-4)'},
  caseHead: {flex: 1, minWidth: 240},
  caseTitle: {margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 500, fontSize: {default: 30, [PHONE]: 25}, lineHeight: {default: '38px', [PHONE]: '32px'}, textWrap: 'balance'},
  caseCite: {marginBlockStart: 4, fontFamily: SERIF, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)'},
  verdict: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', paddingBlock: 'var(--spacing-3)', paddingInline: 'var(--spacing-4)', borderRadius: 'var(--radius-container)', fontSize: 15, lineHeight: '23px', textWrap: 'pretty'},
  verdictGood: {backgroundColor: 'var(--cw-good-bg)'},
  verdictCare: {backgroundColor: 'var(--cw-care-bg)'},
  verdictBad: {backgroundColor: 'var(--cw-bad-bg)'},
  sectionTitle: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  sectionTop: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 32, marginBlockEnd: 'var(--spacing-2)'},
  quotes: {display: 'grid', gridTemplateColumns: {default: 'repeat(2, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-6)'},
  quote: {margin: 0, marginBlockStart: 'var(--spacing-1)', fontFamily: SERIF, fontSize: 17, lineHeight: '28px'},
  quoteNone: {color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: 15, lineHeight: '24px'},
  odd: {backgroundColor: 'var(--cw-mark)', color: 'inherit', borderRadius: 3, paddingInline: 2},
  matches: {display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--cw-good)', fontWeight: 500},
  // ---- history ----
  lane: {display: 'grid', gridTemplateColumns: {default: '96px minmax(0, 1fr)', [PHONE]: '84px minmax(0, 1fr)'}, alignItems: 'center', height: 40},
  track: {position: 'relative', height: '100%', borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginInlineEnd: 14},
  dot: {
    position: 'absolute',
    top: 4,
    width: 32,
    height: 32,
    marginInlineStart: -16,
    padding: 5,
    borderWidth: 0,
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    cursor: 'pointer',
    outline: RING,
    outlineOffset: -2,
  },
  dotAt: (left: string) => ({insetInlineStart: left}),
  dotOn: {backgroundColor: 'var(--cw-soft)', boxShadow: 'inset 0 0 0 2px var(--color-accent)'},
  axis: {position: 'relative', height: 24, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', marginInlineEnd: 14},
  tick: {position: 'absolute', top: 4, transform: 'translateX(-50%)', fontVariantNumeric: 'tabular-nums'},
  laterCard: {
    display: 'grid',
    gap: 2,
    marginBlockStart: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-muted)',
  },
  laterSays: {margin: 0, marginBlockStart: 2, fontSize: 15, lineHeight: '23px'},
  // ---- substitutes ----
  subs: {display: 'grid'},
  sub: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) auto', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'start',
    gap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-4)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  subWhy: {margin: 0, marginBlockStart: 'var(--spacing-2)', fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  subQuote: {margin: 0, marginBlockStart: 2, fontFamily: SERIF, fontSize: 16, lineHeight: '25px'},
  readBy: {display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M20.5 10.6A7 7 0 1 0 20.5 19.4" fill="none" stroke="var(--color-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.6" cy="15" r="2.3" fill="var(--color-on-accent)" />
    </svg>
  );
}

/** A shape per standing, so color is never the only cue. */
function Signal({standing, isLarge = false, label = STANDING_NAME[standing]}: {standing: Standing; isLarge?: boolean; label?: string}) {
  const color = standing === 'good' ? 'var(--cw-good)' : standing === 'caution' ? 'var(--cw-care)' : 'var(--cw-bad)';
  const ink = {fill: 'none', stroke: 'var(--cw-on-sign)', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  return (
    <svg viewBox="0 0 22 22" role="img" aria-label={label} {...stylex.props(s.sign, isLarge && s.signLarge)}>
      {standing === 'good' ? <><circle cx="11" cy="11" r="10" fill={color} /><path d="m6.8 11.3 2.9 2.9 5.5-6" {...ink} /></> : null}
      {standing === 'caution' ? <><path d="M9.4 2.4a1.9 1.9 0 0 1 3.2 0l8 14a1.9 1.9 0 0 1-1.6 2.9H3a1.9 1.9 0 0 1-1.6-2.9z" fill={color} /><path d="M11 7.8v4.6M11 15.8v.01" {...ink} /></> : null}
      {standing === 'overruled' ? <><path d="M7 1h8l6 6v8l-6 6H7l-6-6V7z" fill={color} /><path d="M6.6 11h8.8" {...ink} /></> : null}
      {standing === 'missing' ? <><path d="M7 1h8l6 6v8l-6 6H7l-6-6V7z" fill={color} /><path d="M8.6 8.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.8-1.2 1.6M11 15.6v.01" {...ink} /></> : null}
    </svg>
  );
}

const LANE_STANDING: Record<Lane, Standing> = {followed: 'good', questioned: 'caution', overruled: 'overruled'};

function History({item}: {item: Case}) {
  const worst = item.later.findIndex(entry => entry.lane === O);
  const firstDoubt = item.later.findIndex(entry => entry.lane === Q);
  const [picked, setPicked] = useState(worst >= 0 ? worst : firstDoubt >= 0 ? firstDoubt : item.later.length - 1);
  const start = item.year;
  const span = LAST_YEAR - start;
  const leftOf = (year: number) => \`\${3 + ((year - start) / span) * 97}%\`;
  const years = Array.from({length: span + 1}, (_, index) => start + index).filter(year => (LAST_YEAR - year) % (span > 6 ? 3 : 2) === 0);
  const entry = item.later[picked];
  return (
    <section>
      <div {...stylex.props(s.sectionTop)}>
        <h3 {...stylex.props(s.sectionTitle)}>What later courts did with it</h3>
      </div>
      {LANES.map(lane => (
        <div key={lane.id} {...stylex.props(s.lane)}>
          <span {...stylex.props(s.quiet)}>{lane.name}</span>
          <div {...stylex.props(s.track)}>
            {item.later.map((later, index) => {
              if (later.lane !== lane.id) return null;
              const left = leftOf(later.year);
              return (
                <button
                  key={later.name}
                  type="button"
                  aria-label={\`\${later.name}, \${later.year}\`}
                  aria-pressed={index === picked}
                  onClick={() => setPicked(index)}
                  {...stylex.props(s.dot, index === picked && s.dotOn, s.dotAt(left))}>
                  <Signal standing={LANE_STANDING[lane.id]} label={lane.name} />
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div {...stylex.props(s.lane)} style={{height: 24}}>
        <span />
        <div {...stylex.props(s.axis)}>
          {years.map(year => {
            const left = leftOf(year);
            return <span key={year} {...stylex.props(s.tick, s.quiet, s.dotAt(left))}>{year}</span>;
          })}
        </div>
      </div>
      <div aria-live="polite" {...stylex.props(s.laterCard)}>
        <span {...stylex.props(s.caseName)}>{entry.name}</span>
        <span {...stylex.props(s.quiet)}>{entry.court} {entry.year}</span>
        <p {...stylex.props(s.laterSays)}>{entry.says}</p>
      </div>
    </section>
  );
}

function Quote({text, other}: {text: string; other: string}) {
  return (
    <blockquote {...stylex.props(s.quote)}>
      “{wordsMissingFrom(text, other).map((part, index) => (
        <span key={index}>{index > 0 ? ' ' : ''}{part.isExtra ? <mark {...stylex.props(s.odd)}>{part.word}</mark> : part.word}</span>
      ))}”
    </blockquote>
  );
}

// ============= PAGE =============

export default function CitationsAuthorityChecker() {
  const isNarrow = useMediaQuery('(max-width: 959px)');
  const [work, setWork] = useState<Work>({replaced: {}, corrected: [], read: []});
  const [selected, setSelected] = useState('ostrower');
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [isApproved, setIsApproved] = useState(false);

  const item = CASES.find(entry => entry.id === selected) ?? CASES[0];
  const shown = shownOf(item, work);
  const isReplaced = work.replaced[item.id] !== undefined;
  const isCorrected = work.corrected.includes(item.id);
  const needle = search.trim().toLowerCase();
  const found = CASES.filter(entry => \`\${shownOf(entry, work).name} \${shownOf(entry, work).cite}\`.toLowerCase().includes(needle));
  const toFix = CASES.filter(entry => GROUPS[0].standings.includes(shownOf(entry, work).standing)).length;
  const toRead = CASES.filter(entry => !isRead(entry, work)).length;
  const hasWrongQuote = !isReplaced && item.opinion !== null && shown.memo !== item.opinion;

  function update(change: (work: Work) => Work) {
    setWork(change);
    setIsApproved(false);
  }

  const list = (
    <div {...stylex.props(s.list)}>
      <div {...stylex.props(s.search)}>
        <TextInput label="Find a case" isLabelHidden placeholder="Find a case" startIcon={SearchIcon} value={search} onChange={setSearch} hasClear />
      </div>
      {found.length === 0 ? <EmptyState isCompact title="No case matches" description={\`The memo does not cite “\${search.trim()}”.\`} /> : null}
      {GROUPS.map(group => {
        const rows = found.filter(entry => group.standings.includes(shownOf(entry, work).standing));
        if (rows.length === 0) return null;
        return (
          <section key={group.title}>
            <h2 {...stylex.props(s.groupTitle)}>{group.title}<span {...stylex.props(s.count)}>{rows.length}</span></h2>
            {rows.map(entry => {
              const view = shownOf(entry, work);
              const isOn = entry.id === item.id && !isNarrow;
              return (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => {
                    setSelected(entry.id);
                    setIsOpen(true);
                  }}
                  {...stylex.props(s.row, isOn && s.rowOn)}>
                  <Signal standing={view.standing} />
                  <span {...stylex.props(s.rowText)}>
                    <span {...stylex.props(s.caseName)}>{view.name}</span>
                    <span {...stylex.props(s.quiet)}>Memo page {entry.memoPage}</span>
                  </span>
                  {isRead(entry, work) ? <span /> : <span role="img" aria-label="Nobody has read it yet" {...stylex.props(s.unread)} />}
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );

  const detail = (
    <div {...stylex.props(s.scroller)}>
      <article key={item.id} {...stylex.props(s.column)}>
        {isNarrow ? (
          <div {...stylex.props(s.back)}><Button variant="ghost" label="All cases" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={() => setIsOpen(false)} /></div>
        ) : null}
        <div {...stylex.props(s.caseTop)}>
          <div {...stylex.props(s.caseHead)}>
            <h2 {...stylex.props(s.caseTitle)}>{shown.name}</h2>
            <div {...stylex.props(s.caseCite)}>{shown.cite}</div>
          </div>
          {isRead(item, work) ? (
            <span {...stylex.props(s.readBy)}><Icon icon={CheckIcon} size="sm" color="inherit" />Read by {readerOf(item, work)}</span>
          ) : (
            <Button variant="secondary" label="I have read it" onClick={() => update(last => ({...last, read: [...last.read, readKey(item, last)]}))} />
          )}
        </div>

        <div {...stylex.props(s.verdict, shown.standing === 'good' ? s.verdictGood : shown.standing === 'caution' ? s.verdictCare : s.verdictBad)}>
          <Signal standing={shown.standing} isLarge />
          <span style={{flex: 1}}>
            {isReplaced ? \`Now cited in place of \${item.name}.\` : isCorrected ? 'The memo now quotes the court word for word.' : item.verdict}
          </span>
          {isReplaced || isCorrected ? (
            <Button
              variant="ghost"
              label="Undo"
              icon={<Icon icon={Undo2Icon} size="sm" />}
              onClick={() =>
                update(last => ({
                  ...last,
                  replaced: Object.fromEntries(Object.entries(last.replaced).filter(([id]) => id !== item.id)),
                  corrected: last.corrected.filter(id => id !== item.id),
                }))
              }
            />
          ) : null}
        </div>

        <section>
          <div {...stylex.props(s.sectionTop)}>
            <h3 {...stylex.props(s.sectionTitle)}>The quote</h3>
            {hasWrongQuote && item.standing === 'caution' ? (
              <Button variant="primary" label="Correct the memo" onClick={() => update(last => ({...last, corrected: [...last.corrected, item.id]}))} />
            ) : null}
            {!hasWrongQuote && (item.opinion !== null || isReplaced) ? (
              <span {...stylex.props(s.matches)}><Icon icon={CheckIcon} size="sm" color="inherit" />Word for word</span>
            ) : null}
          </div>
          <div {...stylex.props(s.quotes)}>
            <div>
              <div {...stylex.props(s.quiet)}>Your memo, page {item.memoPage}</div>
              <Quote text={shown.memo} other={isReplaced ? shown.memo : item.opinion ?? shown.memo} />
            </div>
            <div>
              <div {...stylex.props(s.quiet)}>The opinion, page {shown.page}</div>
              {isReplaced ? <Quote text={shown.memo} other={shown.memo} /> : item.opinion === null ? (
                <p {...stylex.props(s.quote, s.quoteNone)}>We searched all 31 pages. Page {item.page} is about how notice is delivered.</p>
              ) : (
                <Quote text={item.opinion} other={shown.memo} />
              )}
            </div>
          </div>
        </section>

        {item.substitutes && !isReplaced ? (
          <section>
            <div {...stylex.props(s.sectionTop)}><h3 {...stylex.props(s.sectionTitle)}>Cite this instead</h3></div>
            <div {...stylex.props(s.subs)}>
              {item.substitutes.map((substitute, index) => (
                <div key={substitute.name} {...stylex.props(s.sub)}>
                  <div>
                    <div {...stylex.props(s.caseName)}>{substitute.name}</div>
                    <div {...stylex.props(s.quiet)}>{substitute.cite}</div>
                    <p {...stylex.props(s.subQuote)}>“{substitute.quote}”</p>
                    <p {...stylex.props(s.subWhy)}>{substitute.why}</p>
                  </div>
                  <Button
                    variant={index === 0 ? 'primary' : 'secondary'}
                    label="Use this case"
                    onClick={() => update(last => ({...last, replaced: {...last.replaced, [item.id]: index}}))}
                  />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {isReplaced ? null : <History item={item} />}
      </article>
    </div>
  );

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.title)}>
                <h1 {...stylex.props(s.titleName)}>Drag-along rights memo</h1>
                <div {...stylex.props(s.quiet, s.titleNote)}>Kestrel Labs, {CASES.length} cases cited</div>
              </div>
              {isApproved ? (
                <span {...stylex.props(s.approved)}><Icon icon={CheckIcon} size="sm" color="inherit" />Approved</span>
              ) : (
                <>
                  <span {...stylex.props(s.quiet, s.remaining)}>
                    {[toFix > 0 ? \`\${toFix} to fix\` : '', toRead > 0 ? \`\${toRead} to read\` : ''].filter(Boolean).join(', ')}
                  </span>
                  <Button variant="primary" label="Approve" isDisabled={toFix + toRead > 0} onClick={() => setIsApproved(true)} />
                </>
              )}
            </div>
          </LayoutHeader>
        }
        start={isNarrow ? undefined : <LayoutPanel hasDivider padding={0} width={400} label="Cases">{list}</LayoutPanel>}
        content={
          <LayoutContent padding={0} isScrollable={isNarrow && !isOpen}>
            {isNarrow && !isOpen ? list : detail}
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};