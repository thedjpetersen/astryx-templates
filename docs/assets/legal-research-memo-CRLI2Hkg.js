var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Research Memo — a finished legal memorandum, read and checked by the
 * lawyer who has to sign it.
 *
 * Frame: LayoutHeader (mark, title, checked count, export) | LayoutPanel start
 * 256: outline with the strength of each conclusion, then the authorities |
 * LayoutContent: the memo in a 600px measure with notes in the margin beside
 * the paragraph that cites them, then a map of how the cases connect.
 *
 * Every citation carries its page and the words it rests on. Confirming one
 * updates its mark in the text, the margin, and the count. Taking one out
 * strikes the sentence, and the strength of that conclusion is worked out again
 * from the authorities that remain.
 *
 * Responsive contract:
 * - >=1180px: outline, memo, margin notes.
 * - 860 to 1179px: notes fold under the paragraph, one at a time.
 * - <860px: the outline moves into a drawer behind the menu button.
 *
 * Container policy: no cards. The memo is type on a page.
 *
 * Fixture policy: six fictional authorities, nine citations. Fixed dates, no
 * clocks or randomness.
 */

import {useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon, DownloadIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type AuthorityId = 'quillan' | 'aldous' | 'renwick' | 'calder' | 'marden' | 'tallgrass';

interface Authority {
  id: AuthorityId;
  short: string;
  full: string;
  cite: string;
  /** Reporter volume and name, used in short-form citations. */
  reporter: string;
  year: number;
  court: string;
  /** Whether a Delaware court is bound by, or regularly follows, this one. */
  isDelaware: boolean;
  isGood: boolean;
  standing: string;
}

const AUTHORITIES: Authority[] = [
  {
    id: 'quillan',
    short: 'Quillan',
    full: 'In re Quillan Holdings Stockholder Litigation',
    cite: '196 A.3d 702 (Del. 2018)',
    reporter: '196 A.3d',
    year: 2018,
    court: 'Del. Supreme Court',
    isDelaware: true,
    isGood: true,
    standing: 'Binding, never questioned',
  },
  {
    id: 'aldous',
    short: 'Aldous',
    full: 'Aldous Partners v. Meriwether Steel Corp.',
    cite: '912 F.3d 204 (2d Cir. 2019)',
    reporter: '912 F.3d',
    year: 2019,
    court: 'Second Circuit',
    isDelaware: false,
    isGood: true,
    standing: 'Persuasive, still good law',
  },
  {
    id: 'renwick',
    short: 'Renwick',
    full: 'Renwick Data Group v. Talvace, Inc.',
    cite: '488 F. Supp. 3d 512 (S.D.N.Y. 2020)',
    reporter: '488 F. Supp. 3d',
    year: 2020,
    court: 'S.D. New York',
    isDelaware: false,
    isGood: false,
    standing: 'Tallgrass declined to follow it',
  },
  {
    id: 'calder',
    short: 'Calder Point',
    full: 'Calder Point Capital, L.P. v. Ostrand Systems, Inc.',
    cite: '214 A.3d 887 (Del. Ch. 2021)',
    reporter: '214 A.3d',
    year: 2021,
    court: 'Court of Chancery',
    isDelaware: true,
    isGood: true,
    standing: 'Followed twice',
  },
  {
    id: 'marden',
    short: 'Marden',
    full: 'Marden v. Copley Square Ventures LLC',
    cite: '197 N.E.3d 1044 (Mass. App. Ct. 2022)',
    reporter: '197 N.E.3d',
    year: 2022,
    court: 'Mass. Appeals Court',
    isDelaware: false,
    isGood: false,
    standing: 'Out of state, lower court',
  },
  {
    id: 'tallgrass',
    short: 'Tallgrass',
    full: 'Tallgrass Analytics, Inc. v. Veery Capital Partners, L.P.',
    cite: '301 A.3d 118 (Del. Ch. 2023)',
    reporter: '301 A.3d',
    year: 2023,
    court: 'Court of Chancery',
    isDelaware: true,
    isGood: true,
    standing: 'Recent, not yet cited against',
  },
];
const authorityOf = (id: AuthorityId) => AUTHORITIES.find(item => item.id === id) as Authority;

/** How later cases treat earlier ones. */
const LINKS: Array<{from: AuthorityId; to: AuthorityId; isAgainst: boolean}> = [
  {from: 'renwick', to: 'quillan', isAgainst: true},
  {from: 'calder', to: 'quillan', isAgainst: false},
  {from: 'marden', to: 'calder', isAgainst: false},
  {from: 'tallgrass', to: 'calder', isAgainst: false},
  {from: 'tallgrass', to: 'renwick', isAgainst: true},
];

interface Cite {
  authority: AuthorityId;
  pin: number;
  quote: string;
}
const CITES: Record<string, Cite> = {
  c1: {
    authority: 'quillan',
    pin: 711,
    quote:
      'Special voting rights must be expressed clearly in the certificate. They will not be implied.',
  },
  c2: {
    authority: 'calder',
    pin: 894,
    quote:
      'The holders bargained for a vote that would end when their stake fell. It fell, and the vote ended.',
  },
  c3: {
    authority: 'quillan',
    pin: 713,
    quote:
      'Where the certificate is ambiguous, we resolve the doubt against the party claiming the power to block.',
  },
  c4: {
    authority: 'calder',
    pin: 896,
    quote:
      'The lapse takes effect when the threshold is crossed and requires no further corporate act.',
  },
  c5: {
    authority: 'tallgrass',
    pin: 127,
    quote:
      'Ownership is measured on the record date fixed for the consent, not on the date the shares were issued.',
  },
  c6: {
    authority: 'aldous',
    pin: 219,
    quote: 'A solicitation that follows the notice terms of the governing agreement is effective.',
  },
  c7: {
    authority: 'renwick',
    pin: 519,
    quote:
      'The provision continued to govern consents solicited before the holders fell below the threshold.',
  },
  c8: {
    authority: 'tallgrass',
    pin: 131,
    quote: 'We decline to follow Renwick, which did not consider the record date.',
  },
  c9: {
    authority: 'marden',
    pin: 1049,
    quote: 'Sophisticated investors purchased precisely the lapse they now protest.',
  },
};

interface Paragraph {
  id: string;
  /** Prose with citations written as [[cite]]. */
  text: string;
}
interface Section {
  id: string;
  nav: string;
  heading: string;
  paragraphs: Paragraph[];
  isConclusion?: boolean;
}

const SECTIONS: Section[] = [
  {
    id: 'question',
    nav: 'Question',
    heading: 'Question',
    paragraphs: [
      {
        id: 'q',
        text: 'Can the Series C close without a separate vote of the junior preferred? Article IV of the charter gives those holders a veto only while they keep at least 30% of the shares they were first issued. They now hold 24.6%.',
      },
    ],
  },
  {
    id: 'answer',
    nav: 'Short answer',
    heading: 'Short answer',
    paragraphs: [
      {
        id: 'a',
        text: 'Probably yes. Delaware courts will not find a blocking right that a charter does not state clearly.[[c1]] The Court of Chancery has enforced an ownership condition like this one exactly as written.[[c2]] The weakest part of this advice is Part 3, on fiduciary review.',
      },
    ],
  },
  {
    id: 'lapse',
    nav: 'The veto has lapsed',
    heading: '1. The veto lapsed on its own terms',
    isConclusion: true,
    paragraphs: [
      {
        id: 'l1',
        text: 'The charter says the junior preferred’s protections “shall be of no further force” once the holders fall below 30%. Any doubt about that wording is resolved against the holders.[[c3]] No board action or notice is needed for the veto to end.[[c4]]',
      },
      {
        id: 'l2',
        text: 'Timing points the same way. Ownership is measured on the record date for the vote.[[c5]] On June 30 the holders stood at 24.6%, after their sales to Meridian Growth Partners in the spring.',
      },
    ],
  },
  {
    id: 'consent',
    nav: 'The consent was valid',
    heading: '2. The written consent was properly run',
    isConclusion: true,
    paragraphs: [
      {
        id: 'v1',
        text: 'Common and senior preferred holders approved the charter amendment by written consent. A consent that follows the notice terms of the governing agreement stands, even if some holders dislike the deal.[[c6]]',
      },
      {
        id: 'v2',
        text: 'One federal court let a lapsed veto survive for a consent that began before the lapse.[[c7]] Chancery has since declined to follow that decision.[[c8]] Our record date also came after the lapse.',
      },
    ],
  },
  {
    id: 'fiduciary',
    nav: 'No fiduciary rescue',
    heading: '3. A court is unlikely to restore the vote',
    isConclusion: true,
    paragraphs: [
      {
        id: 'f1',
        text: 'The holders may argue that the implied covenant or fiduciary duty brings the vote back. The one court to face that argument rejected it.[[c9]] It was an intermediate court in Massachusetts, and no Delaware court has ruled on the point. Treat this part as direction, not as settled law.',
      },
    ],
  },
];

const citesIn = (text: string) => [...text.matchAll(/\\[\\[(\\w+)\\]\\]/g)].map(match => match[1]);
const ORDER = SECTIONS.flatMap(section =>
  section.paragraphs.flatMap(paragraph => citesIn(paragraph.text)),
);

type State = 'checked' | 'removed';
type States = Record<string, State | undefined>;

const START: States = {
  c1: 'checked',
  c2: 'checked',
  c3: 'checked',
  c4: 'checked',
  c5: 'checked',
  c6: 'checked',
  c8: 'checked',
};

type Strength = 'Strong' | 'Fair' | 'Thin';
/** Two good Delaware authorities make a conclusion strong. One good authority makes it fair. */
function strengthOf(section: Section, states: States): Strength {
  const live = section.paragraphs
    .flatMap(paragraph => citesIn(paragraph.text))
    .filter(id => states[id] !== 'removed');
  const good = new Set(live.map(id => CITES[id].authority).filter(id => authorityOf(id).isGood));
  const delaware = [...good].filter(id => authorityOf(id).isDelaware);
  if (delaware.length >= 2) return 'Strong';
  return good.size >= 1 ? 'Fair' : 'Thin';
}

const shortForm = (id: string) => {
  const cite = CITES[id];
  const authority = authorityOf(cite.authority);
  return {name: authority.short, rest: \`\${authority.reporter} at \${cite.pin}\`};
};

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-text-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-icon-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1027)',
  '--color-accent-muted': 'light-dark(rgba(90, 42, 84, 0.09), rgba(221, 179, 214, 0.14))',
  '--color-background-body': 'light-dark(#F6F4F1, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1A191C)',
  '--color-background-card': 'light-dark(#FFFFFF, #1A191C)',
  '--color-text-secondary': 'light-dark(#625C61, #ADA7AE)',
  '--color-border': 'light-dark(#E5E1DC, #343138)',
  '--color-border-emphasized': 'light-dark(#CFC9C2, #4C4851)',
  '--color-neutral': 'light-dark(rgba(66, 48, 34, 0.085), rgba(238, 228, 238, 0.13))',
  '--color-overlay-hover': 'light-dark(rgba(66, 48, 34, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-overlay-pressed': 'light-dark(rgba(66, 48, 34, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-track': 'light-dark(#DBD5CE, #48444D)',
  '--rm-ok': 'light-dark(#22683F, #88D5A5)',
  '--rm-ok-fill': 'light-dark(#3E8C5D, #5FB681)',
  '--rm-warn': 'light-dark(#845000, #EFBC6E)',
  '--rm-warn-fill': 'light-dark(#D28A1C, #DDA548)',
  '--rm-warn-wash': 'light-dark(#FCEFD3, #3D2F13)',
  '--rm-bad': 'light-dark(#AE2A22, #FF9F95)',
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
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 30, height: 30, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},
  sub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  meter: {
    display: {default: 'inline-flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 10,
    fontSize: 14,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  ticks: {display: 'inline-flex', gap: 3},
  tick: {
    width: 8,
    height: 16,
    borderRadius: 3,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'var(--color-track)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  tickOk: {backgroundColor: 'var(--rm-ok-fill)'},
  tickOut: {backgroundColor: 'var(--rm-bad)'},

  // ---- outline ----
  side: {display: 'flex', flexDirection: 'column', gap: 28, padding: 'var(--spacing-4)'},
  drawerHead: {padding: 'var(--spacing-4)', paddingBlockEnd: 0},
  sideHead: {
    margin: 0,
    marginBlockEnd: 'var(--spacing-1)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  plain: {listStyle: 'none', margin: 0, padding: 0},
  navRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2)',
    width: 'calc(100% + 16px)',
    minHeight: 36,
    marginInline: -8,
    paddingInline: 8,
    paddingBlock: 6,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  navOn: {backgroundColor: 'var(--color-accent-muted)'},
  strength: {fontSize: 13, color: 'var(--rm-ok)', whiteSpace: 'nowrap'},
  fair: {color: 'var(--color-text-secondary)'},
  thin: {color: 'var(--rm-warn)', fontWeight: 600},
  authName: {display: 'block', fontWeight: 600},
  glyph: {width: 14, height: 14, flexShrink: 0},
  authRow: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'start',
    paddingBlock: 8,
  },
  authGlyph: {display: 'inline-flex', height: 20, alignItems: 'center'},
  count: {fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},

  // ---- memo ----
  sheet: {backgroundColor: 'var(--color-background-surface)', minHeight: '100%'},
  memo: {
    maxWidth: 1000,
    marginInline: 'auto',
    paddingBlock: {default: 48, [PHONE]: 28},
    paddingInline: {default: 40, [PHONE]: 20},
    boxSizing: 'border-box',
  },
  memoNarrow: {maxWidth: 680},
  title: {
    margin: 0,
    maxWidth: 600,
    fontFamily: SERIF,
    fontSize: {default: 36, [PHONE]: 27},
    lineHeight: {default: '44px', [PHONE]: '35px'},
    fontWeight: 700,
    letterSpacing: '-0.016em',
    textWrap: 'balance',
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: 'var(--spacing-5)',
    rowGap: 4,
    margin: 0,
    marginBlockStart: 'var(--spacing-5)',
    paddingBlockEnd: 'var(--spacing-5)',
    maxWidth: 600,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-text-primary)',
    fontSize: 15,
    lineHeight: '23px',
  },
  factName: {color: 'var(--color-text-secondary)'},
  factValue: {margin: 0},
  section: {scrollMarginBlockStart: 16},
  h2: {
    margin: 0,
    marginBlockStart: 36,
    marginBlockEnd: 8,
    maxWidth: 600,
    fontFamily: SERIF,
    fontSize: 21,
    lineHeight: '29px',
    fontWeight: 700,
    letterSpacing: '-0.006em',
  },
  thinNote: {
    display: 'inline-block',
    marginBlockEnd: 10,
    paddingBlock: 3,
    paddingInline: 9,
    borderRadius: 7,
    backgroundColor: 'var(--rm-warn-wash)',
    color: 'var(--rm-warn)',
    fontSize: 13,
    lineHeight: '19px',
    fontWeight: 600,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 600px) 264px',
    columnGap: 56,
    alignItems: 'start',
  },
  rowNarrow: {gridTemplateColumns: 'minmax(0, 1fr)'},
  p: {
    margin: 0,
    marginBlockEnd: 16,
    fontFamily: SERIF,
    fontSize: {default: 18, [PHONE]: 17},
    lineHeight: {default: '30px', [PHONE]: '28px'},
    textWrap: 'pretty',
  },
  struck: {
    textDecoration: 'line-through',
    textDecorationThickness: 1.5,
    textDecorationColor: 'var(--rm-bad)',
    color: 'var(--color-text-secondary)',
  },
  cite: {
    display: 'inline',
    paddingBlock: 1,
    paddingInline: 5,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      ':hover': {default: 'var(--color-accent-muted)', [HOVER]: 'var(--color-overlay-pressed)'},
    },
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: '0.86em',
    lineHeight: '22px',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 1,
  },
  citeOpen: {backgroundColor: 'var(--rm-warn-wash)', color: 'var(--rm-warn)'},
  citeOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  // ---- margin notes ----
  notes: {display: 'grid', gap: 14, paddingBlockStart: 5, paddingBlockEnd: 16},
  notesNarrow: {paddingBlockStart: 0, paddingBlockEnd: 20},
  note: {
    paddingInlineStart: 14,
    borderInlineStartWidth: 2,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border-emphasized)',
    fontSize: 14,
    lineHeight: '20px',
  },
  noteOn: {borderInlineStartColor: 'var(--color-accent)'},
  noteButton: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 8,
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  noteName: {fontWeight: 600},
  noteWhere: {
    gridColumn: '1 / -1',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  noteBody: {marginBlockStart: 8},
  quote: {margin: 0, fontFamily: SERIF, fontSize: 15.5, lineHeight: '23px', textWrap: 'pretty'},
  noteMeta: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    marginBlockStart: 8,
    color: 'var(--color-text-secondary)',
  },
  noteMetaGlyph: {display: 'inline-flex', alignItems: 'center', height: 20},
  noteActions: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-1)', marginBlockStart: 10},
  ok: {display: 'inline-flex', color: 'var(--rm-ok)'},
  todo: {color: 'var(--rm-warn)', fontWeight: 600, fontSize: 13},
  out: {color: 'var(--rm-bad)', fontWeight: 600, fontSize: 13},

  // ---- case map ----
  map: {maxWidth: 600, marginBlockStart: 8},
  mapSvg: {display: 'block', width: '100%', height: 'auto', overflow: 'visible'},
  arc: {fill: 'none', stroke: 'var(--rm-ok-fill)', strokeWidth: 2, strokeLinecap: 'round'},
  arcAgainst: {stroke: 'var(--rm-warn-fill)', strokeDasharray: '1 5'},
  arcFaint: {opacity: 0.18},
  axis: {stroke: 'var(--color-border-emphasized)', strokeWidth: 1.5},
  mapLabels: {display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))'},
  mapButton: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    marginBlockStart: -20,
    paddingBlockEnd: 6,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: {default: 14, [PHONE]: 12},
    lineHeight: '18px',
    fontWeight: 600,
    textAlign: 'center',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  node: {
    display: 'block',
    boxSizing: 'border-box',
    width: 22,
    height: 22,
    marginBlock: 9,
    borderRadius: 'var(--radius-full)',
    borderWidth: 4,
    borderStyle: 'solid',
    borderColor: 'var(--rm-ok-fill)',
    backgroundColor: 'var(--color-background-surface)',
  },
  nodeWarn: {borderColor: 'var(--rm-warn-fill)'},
  nodeOn: {backgroundColor: 'var(--color-accent)', borderColor: 'var(--color-accent)'},
  year: {
    fontWeight: 400,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  key: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-5)',
    rowGap: 4,
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  keyItem: {display: 'inline-flex', alignItems: 'center', gap: 8},

  // ---- export ----
  form: {display: 'grid', gap: 'var(--spacing-5)', padding: 'var(--spacing-4)'},
  warnLine: {margin: 0, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)'},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path
        d="M20.6 10.4A7.3 7.3 0 1 0 20.6 19.6"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="15.2" cy="15" r="2" fill="var(--color-on-accent)" />
    </svg>
  );
}

/** A green disc for good law, an amber flag for a case to be careful with. */
function Standing({isGood}: {isGood: boolean}) {
  if (isGood) {
    return (
      <svg viewBox="0 0 14 14" role="img" aria-label="Good law" {...stylex.props(s.glyph)}>
        <circle cx="7" cy="7" r="5.5" fill="var(--rm-ok-fill)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 14 14" role="img" aria-label="Use with care" {...stylex.props(s.glyph)}>
      <path d="M2.5 1v12" stroke="var(--rm-warn-fill)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3 1.8h9.2L9.6 5l2.6 3.2H3z" fill="var(--rm-warn-fill)" />
    </svg>
  );
}

interface NoteProps {
  id: string;
  state: State | undefined;
  isOpen: boolean;
  onOpen: () => void;
  onState: (state: State | undefined) => void;
}

function MarginNote({id, state, isOpen, onOpen, onState}: NoteProps) {
  const cite = CITES[id];
  const authority = authorityOf(cite.authority);
  return (
    <li {...stylex.props(s.note, isOpen && s.noteOn)}>
      <button type="button" aria-expanded={isOpen} onClick={onOpen} {...stylex.props(s.noteButton)}>
        <span {...stylex.props(s.noteName)}>{authority.short}</span>
        {state === 'checked' && (
          <span {...stylex.props(s.ok)}>
            <Icon icon={CheckIcon} size="sm" label="Checked" />
          </span>
        )}
        {state === undefined && <span {...stylex.props(s.todo)}>To check</span>}
        {state === 'removed' && <span {...stylex.props(s.out)}>Taken out</span>}
        <span {...stylex.props(s.noteWhere)}>
          {authority.court}, page {cite.pin}
        </span>
      </button>
      {isOpen && (
        <div {...stylex.props(s.noteBody)}>
          <p {...stylex.props(s.quote)}>“{cite.quote}”</p>
          <div {...stylex.props(s.noteMeta)}>
            <span {...stylex.props(s.noteMetaGlyph)}>
              <Standing isGood={authority.isGood} />
            </span>
            {authority.standing}
          </div>
          <div {...stylex.props(s.noteActions)}>
            {state === undefined && (
              <>
                <Button
                  label="It says this"
                  size="sm"
                  variant="primary"
                  onClick={() => onState('checked')}
                />
                <Button label="Take it out" size="sm" onClick={() => onState('removed')} />
              </>
            )}
            {state === 'removed' && (
              <Button label="Put it back" size="sm" onClick={() => onState(undefined)} />
            )}
            {state === 'checked' && (
              <Button label="Take it out" size="sm" onClick={() => onState('removed')} />
            )}
          </div>
        </div>
      )}
    </li>
  );
}

const COLUMN = 100;
const columnOf = (id: AuthorityId) =>
  AUTHORITIES.findIndex(item => item.id === id) * COLUMN + COLUMN / 2;

function CaseMap({
  selected,
  onSelect,
}: {
  selected: AuthorityId | null;
  onSelect: (id: AuthorityId) => void;
}) {
  return (
    <div {...stylex.props(s.map)}>
      <svg viewBox="0 0 600 130" aria-hidden="true" {...stylex.props(s.mapSvg)}>
        <path d="M50 130H550" {...stylex.props(s.axis)} />
        {LINKS.map(link => {
          const from = columnOf(link.from);
          const to = columnOf(link.to);
          const height = Math.min(118, Math.abs(from - to) * 0.42 + 24);
          const isFaint = selected !== null && link.from !== selected && link.to !== selected;
          return (
            <path
              key={\`\${link.from}-\${link.to}\`}
              d={\`M\${from} 116C\${from} \${116 - height} \${to} \${116 - height} \${to} 116\`}
              {...stylex.props(s.arc, link.isAgainst && s.arcAgainst, isFaint && s.arcFaint)}
            />
          );
        })}
      </svg>
      <div {...stylex.props(s.mapLabels)}>
        {AUTHORITIES.map(authority => (
          <button
            key={authority.id}
            type="button"
            aria-pressed={selected === authority.id}
            aria-label={\`\${authority.full}, \${authority.year}\`}
            onClick={() => onSelect(authority.id)}
            {...stylex.props(s.mapButton)}>
            <span
              {...stylex.props(
                s.node,
                !authority.isGood && s.nodeWarn,
                selected === authority.id && s.nodeOn,
              )}
            />
            {authority.short}
            <span {...stylex.props(s.year)}>{authority.year}</span>
          </button>
        ))}
      </div>
      <div {...stylex.props(s.key)}>
        <span {...stylex.props(s.keyItem)}>
          <svg width="28" height="10" aria-hidden="true">
            <path d="M2 5h24" {...stylex.props(s.arc)} />
          </svg>
          Follows
        </span>
        <span {...stylex.props(s.keyItem)}>
          <svg width="28" height="10" aria-hidden="true">
            <path d="M2 5h24" {...stylex.props(s.arc, s.arcAgainst)} />
          </svg>
          Disagrees with
        </span>
      </div>
    </div>
  );
}

/** The memo as plain text, or as HTML that Word opens. */
function exportText(
  states: States,
  isWord: boolean,
  hasMarks: boolean,
  hasQuotes: boolean,
): string {
  const line = (tag: string, text: string) => (isWord ? \`<\${tag}>\${text}</\${tag}>\` : \`\${text}\\n\`);
  const out: string[] = [line('h1', 'Can the Series C close without a junior preferred vote?')];
  out.push(
    line('p', 'To: Julian Voss. From: Priya Khanna. July 15, 2026. Kestrel Labs, Series C.'),
  );
  SECTIONS.forEach(section => {
    out.push(line('h2', section.heading));
    section.paragraphs.forEach(paragraph => {
      const parts = paragraph.text.split(/\\[\\[(\\w+)\\]\\]/);
      let text = '';
      for (let i = 0; i < parts.length; i += 2) {
        const id = parts[i + 1];
        if (id && states[id] === 'removed') continue;
        text += parts[i];
        if (id) {
          const form = shortForm(id);
          const flag = hasMarks && states[id] === undefined ? ' [not checked]' : '';
          text += \` \${isWord ? \`<i>\${form.name}</i>\` : form.name}, \${form.rest}\${flag}.\`;
        }
      }
      out.push(line('p', text));
    });
  });
  out.push(line('h2', 'Authorities'));
  AUTHORITIES.filter(item =>
    ORDER.some(id => CITES[id].authority === item.id && states[id] !== 'removed'),
  ).forEach(item => out.push(line('p', \`\${item.full}, \${item.cite}\`)));
  if (hasQuotes) {
    out.push(line('h2', 'Quoted passages'));
    ORDER.filter(id => states[id] !== 'removed').forEach(id => {
      const form = shortForm(id);
      out.push(line('p', \`\${form.name}, \${form.rest}: “\${CITES[id].quote}”\`));
    });
  }
  return isWord
    ? \`<html><meta charset="utf-8"><body>\${out.join('')}</body></html>\`
    : out.join('\\n');
}

// ============= PAGE =============

export default function LegalResearchMemo() {
  const hasMargin = useMediaQuery('(min-width: 1180px)', true);
  const hasSide = useMediaQuery('(min-width: 860px)', true);
  const [states, setStates] = useState<States>(START);
  const [active, setActive] = useState<string | null>('c2');
  const [authority, setAuthority] = useState<AuthorityId | null>(null);
  const [isSideOpen, setIsSideOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [format, setFormat] = useState('word');
  const [hasMarks, setHasMarks] = useState(true);
  const [hasQuotes, setHasQuotes] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);

  const live = ORDER.filter(id => states[id] !== 'removed');
  const checked = live.filter(id => states[id] === 'checked').length;
  const left = live.length - checked;

  const setState = (id: string, state: State | undefined) =>
    setStates(map => ({...map, [id]: state}));
  const go = (id: string) =>
    window.setTimeout(
      () => document.getElementById(id)?.scrollIntoView({block: 'start', behavior: 'smooth'}),
      30,
    );
  const reveal = (id: string) => {
    setActive(id);
    window.setTimeout(
      () =>
        document
          .getElementById(\`cite-\${id}\`)
          ?.scrollIntoView({block: 'center', behavior: 'smooth'}),
      30,
    );
  };
  const pickAuthority = (id: AuthorityId) => {
    const next = authority === id ? null : id;
    setAuthority(next);
    setIsSideOpen(false);
    return next;
  };

  const download = () => {
    const link = linkRef.current;
    if (!link) return;
    const isWord = format === 'word';
    link.download = isWord ? 'junior-preferred-memo.doc' : 'junior-preferred-memo.txt';
    link.href = \`data:\${isWord ? 'application/msword' : 'text/plain'};charset=utf-8,\${encodeURIComponent(exportText(states, isWord, hasMarks, hasQuotes))}\`;
    link.click();
    setIsExporting(false);
  };

  const renderParagraph = (paragraph: Paragraph): ReactNode[] => {
    const parts = paragraph.text.split(/\\[\\[(\\w+)\\]\\]/);
    const out: ReactNode[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      const id = parts[i + 1];
      const isOut = id !== undefined && states[id] === 'removed';
      // Only the sentence that leaned on the citation is struck.
      const cut = isOut ? parts[i].trimEnd().slice(0, -1).lastIndexOf('. ') + 1 : 0;
      if (cut > 0) out.push(parts[i].slice(0, cut + 1));
      out.push(
        <span key={i} {...stylex.props(isOut && s.struck)}>
          {parts[i].slice(cut > 0 ? cut + 1 : 0)}
        </span>,
      );
      if (!id) continue;
      const form = shortForm(id);
      const isOn = active === id || CITES[id].authority === authority;
      out.push(' ');
      out.push(
        <button
          key={id}
          id={\`cite-\${id}\`}
          type="button"
          aria-pressed={active === id}
          onClick={() => setActive(active === id ? null : id)}
          {...stylex.props(
            s.cite,
            states[id] === undefined && s.citeOpen,
            isOut && s.struck,
            isOn && s.citeOn,
          )}>
          <i>{form.name}</i>, {form.rest}
        </button>,
      );
    }
    return out;
  };

  const side = (
    <div {...stylex.props(s.side)}>
      <nav aria-label="Outline">
        <h2 {...stylex.props(s.sideHead)}>Outline</h2>
        <ul {...stylex.props(s.plain)}>
          {SECTIONS.map(section => {
            const strength = strengthOf(section, states);
            return (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsSideOpen(false);
                    go(section.id);
                  }}
                  {...stylex.props(s.navRow)}>
                  {section.nav}
                  {section.isConclusion && (
                    <span
                      {...stylex.props(
                        s.strength,
                        strength === 'Fair' && s.fair,
                        strength === 'Thin' && s.thin,
                      )}>
                      {strength}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <section aria-label="Authorities">
        <h2 {...stylex.props(s.sideHead)}>Authorities</h2>
        <ul {...stylex.props(s.plain)}>
          {AUTHORITIES.map(item => {
            const uses = live.filter(id => CITES[id].authority === item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={authority === item.id}
                  onClick={() => {
                    const next = pickAuthority(item.id);
                    if (next && uses[0]) reveal(uses[0]);
                  }}
                  {...stylex.props(s.navRow, s.authRow, authority === item.id && s.navOn)}>
                  <span {...stylex.props(s.authGlyph)}>
                    <Standing isGood={item.isGood} />
                  </span>
                  <span style={{minWidth: 0}}>
                    <span {...stylex.props(s.authName)}>{item.short}</span>
                    <span {...stylex.props(s.sub)}>
                      {item.court}, {item.year}
                    </span>
                  </span>
                  <span {...stylex.props(s.count)}>{uses.length}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              {hasSide ? (
                <Mark />
              ) : (
                <IconButton
                  label="Outline and authorities"
                  variant="ghost"
                  icon={<Icon icon={MenuIcon} size="sm" />}
                  onClick={() => setIsSideOpen(true)}
                />
              )}
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Junior preferred memo
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {left === 0
                    ? 'Every citation checked'
                    : \`\${checked} of \${live.length} citations checked\`}
                </span>
              </div>
              <span {...stylex.props(s.meter)}>
                <span role="group" aria-label="Citations in order" {...stylex.props(s.ticks)}>
                  {ORDER.map(id => (
                    <button
                      key={id}
                      type="button"
                      aria-label={\`\${shortForm(id).name}, \${states[id] === 'checked' ? 'checked' : states[id] === 'removed' ? 'taken out' : 'to check'}\`}
                      onClick={() => reveal(id)}
                      {...stylex.props(
                        s.tick,
                        states[id] === 'checked' && s.tickOk,
                        states[id] === 'removed' && s.tickOut,
                      )}
                    />
                  ))}
                </span>
              </span>
              {left > 0 && hasSide && (
                <Button
                  label="Next to check"
                  onClick={() =>
                    reveal(
                      live.find(id => states[id] === undefined && id !== active) ??
                        live.find(id => states[id] === undefined) ??
                        '',
                    )
                  }
                />
              )}
              <Button
                label="Export"
                variant="primary"
                icon={<Icon icon={DownloadIcon} size="sm" />}
                onClick={() => setIsExporting(true)}
              />
              <a ref={linkRef} href="#export" hidden>
                Download
              </a>
            </div>
          </LayoutHeader>
        }
        start={
          hasSide ? (
            <LayoutPanel hasDivider width={256} padding={0} label="Outline and authorities">
              {side}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} role="main" label="Memo">
            <div {...stylex.props(s.sheet)}>
              <article {...stylex.props(s.memo, !hasMargin && s.memoNarrow)}>
                <h2 {...stylex.props(s.title)}>
                  Can the Series C close without a junior preferred vote?
                </h2>
                <dl {...stylex.props(s.facts)}>
                  <dt {...stylex.props(s.factName)}>To</dt>
                  <dd {...stylex.props(s.factValue)}>Julian Voss</dd>
                  <dt {...stylex.props(s.factName)}>From</dt>
                  <dd {...stylex.props(s.factValue)}>Priya Khanna, drafted with Casewright</dd>
                  <dt {...stylex.props(s.factName)}>Matter</dt>
                  <dd {...stylex.props(s.factValue)}>Kestrel Labs, Series C</dd>
                  <dt {...stylex.props(s.factName)}>Date</dt>
                  <dd {...stylex.props(s.factValue)}>
                    July 15, 2026. Privileged and confidential.
                  </dd>
                </dl>
                {SECTIONS.map(section => (
                  <section
                    key={section.id}
                    id={section.id}
                    aria-label={section.nav}
                    {...stylex.props(s.section)}>
                    <h3 {...stylex.props(s.h2)}>{section.heading}</h3>
                    {section.isConclusion && strengthOf(section, states) === 'Thin' && (
                      <span {...stylex.props(s.thinNote)}>No good authority supports this yet</span>
                    )}
                    {section.paragraphs.map(paragraph => {
                      const ids = citesIn(paragraph.text).filter(id => hasMargin || id === active);
                      return (
                        <div key={paragraph.id} {...stylex.props(s.row, !hasMargin && s.rowNarrow)}>
                          <p {...stylex.props(s.p)}>{renderParagraph(paragraph)}</p>
                          {ids.length > 0 && (
                            <ul
                              aria-label="Citations"
                              {...stylex.props(s.plain, s.notes, !hasMargin && s.notesNarrow)}>
                              {ids.map(id => (
                                <MarginNote
                                  key={id}
                                  id={id}
                                  state={states[id]}
                                  isOpen={active === id}
                                  onOpen={() => setActive(active === id ? null : id)}
                                  onState={state => setState(id, state)}
                                />
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </section>
                ))}
                <section aria-label="How the cases connect">
                  <h3 {...stylex.props(s.h2)}>How the cases connect</h3>
                  <CaseMap selected={authority} onSelect={pickAuthority} />
                </section>
              </article>
            </div>
          </LayoutContent>
        }
      />
      {!hasSide && (
        <Drawer
          isOpen={isSideOpen}
          onOpenChange={setIsSideOpen}
          side="start"
          width={300}
          label="Outline and authorities"
          padding={0}>
          <div {...stylex.props(s.drawerHead)}>
            <DrawerHeader title="In this memo" onOpenChange={setIsSideOpen} />
          </div>
          {side}
        </Drawer>
      )}
      <Dialog isOpen={isExporting} onOpenChange={setIsExporting} width={460}>
        <DialogHeader title="Export memo" onOpenChange={setIsExporting} />
        <div {...stylex.props(s.form)}>
          <SegmentedControl label="Format" layout="fill" value={format} onChange={setFormat}>
            <SegmentedControlItem value="word" label="Word" />
            <SegmentedControlItem value="text" label="Plain text" />
          </SegmentedControl>
          <Switch
            label="Mark citations nobody has checked"
            value={hasMarks}
            onChange={setHasMarks}
          />
          <Switch
            label="Add the quoted passages at the end"
            value={hasQuotes}
            onChange={setHasQuotes}
          />
          <p {...stylex.props(s.warnLine)}>
            {left === 0
              ? 'Every citation has been checked.'
              : \`\${left === 1 ? '1 citation is' : \`\${left} citations are\`} not checked. \${hasMarks ? 'The reader will see which.' : 'The reader will not be told.'}\`}
          </p>
          <div {...stylex.props(s.formEnd)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsExporting(false)} />
            <Button label="Download" variant="primary" onClick={download} />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};