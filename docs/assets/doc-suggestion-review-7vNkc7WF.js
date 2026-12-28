var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Doc Suggestions & Comments: a policy draft with three people's edits in it,
 * settled one at a time or all together.
 *
 * Frame: LayoutHeader (doc title, changes / original / final, undo, accept
 * all) | LayoutContent: outline 200, paper 700, margin 324. The margin scrolls
 * with the paper and every card sits level with the words it is about.
 *
 * Each edit stores only its old and new wording. The word diff in the text, the
 * three views, the outline counts and the progress bar are all worked out from
 * that and from the decisions made so far, so undo is one step back in a list.
 *
 * Responsive contract:
 * - >=1280px: outline | paper | margin.
 * - 1080-1279px: the outline goes; paper and margin stay.
 * - <1080px: the margin goes. The change you are on docks at the bottom with
 *   its buttons, and next / previous walk the text.
 * - <=640px: the paper loses its edges and the view switch gets its own row.
 *
 * Container policy: one sheet of paper, one card per change. Nothing else is
 * boxed.
 *
 * Color policy: tokens for chrome. Each reviewer has one ink, used for their
 * words, their avatar and nothing else.
 *
 * Fixture policy: one fixed document. No clocks, randomness, or network assets.
 */

import {Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CheckIcon, ChevronDownIcon, ChevronUpIcon, Undo2Icon} from 'lucide-react';

// ============= FIXTURES =============

type PersonId = 'mara' | 'tomas' | 'priya' | 'you';
type View = 'changes' | 'original' | 'final';
type Verdict = 'accepted' | 'rejected';

interface Person {
  name: string;
  initials: string;
  role: string;
}

const PEOPLE: Record<PersonId, Person> = {
  mara: {name: 'Mara Lindqvist', initials: 'ML', role: 'Support'},
  tomas: {name: 'Tomás Rey', initials: 'TR', role: 'Legal'},
  priya: {name: 'Priya Nair', initials: 'PN', role: 'Warehouse'},
  you: {name: 'You', initials: 'You', role: 'Owner'},
};

const REVIEWERS: PersonId[] = ['mara', 'tomas', 'priya'];

interface Edit {
  kind: 'edit';
  by: PersonId;
  when: string;
  before: string;
  after: string;
  why: string;
}

interface Note {
  kind: 'note';
  by: PersonId;
  when: string;
  text: string;
  body: string;
  replies: {by: PersonId; when: string; body: string}[];
}

const ITEMS: Record<string, Edit | Note> = {
  e1: {
    kind: 'edit',
    by: 'mara',
    when: '9:12 AM',
    before: 'Customers are entitled to request a refund within 14 days of delivery',
    after: 'You can ask for a refund within 30 days of delivery',
    why: 'Half our tickets are people on day 15. We approve nearly all of them anyway.',
  },
  n1: {
    kind: 'note',
    by: 'tomas',
    when: '10:40 AM',
    text: 'for any reason',
    body: 'Do we mean this for engraved pieces too? Section 3 says no.',
    replies: [{by: 'mara', when: '10:52 AM', body: 'No. Engraved ones can only come back if they are broken.'}],
  },
  e2: {
    kind: 'edit',
    by: 'tomas',
    when: '10:44 AM',
    before: '',
    after: ' The 30 days start when the last parcel of your order arrives.',
    why: 'Split orders have caused two disputes this year.',
  },
  e3: {
    kind: 'edit',
    by: 'mara',
    when: '9:15 AM',
    before: 'in its original condition and packaging',
    after: 'unused',
    why: 'Nobody keeps the box, and we do not need it back.',
  },
  e4: {
    kind: 'edit',
    by: 'priya',
    when: '11:20 AM',
    before: 'Affix the return label to the exterior of the parcel and deliver it to any post office.',
    after: 'Stick the return label on the outside of the parcel and drop it at any post office or locker.',
    why: 'Lockers are 40% of returns now.',
  },
  e5: {
    kind: 'edit',
    by: 'priya',
    when: '11:24 AM',
    before: 'within 10 business days',
    after: 'within 5 business days',
    why: 'We have been at three days since the Tilburg line opened.',
  },
  n2: {
    kind: 'note',
    by: 'priya',
    when: '11:31 AM',
    text: 'the same card you paid with',
    body: 'What happens when the card has expired since?',
    replies: [],
  },
  e6: {
    kind: 'edit',
    by: 'tomas',
    when: '10:58 AM',
    before: 'We reserve the right to refuse any return at our sole discretion.',
    after: '',
    why: 'We cannot enforce this in the EU, and it reads badly.',
  },
  e7: {
    kind: 'edit',
    by: 'mara',
    when: '9:21 AM',
    before: 'personalised items, gift cards and earrings are non-refundable',
    after: 'engraved pieces, gift cards and worn earrings cannot be returned',
    why: 'Unworn earrings are fine. The seal tells us.',
  },
  e8: {
    kind: 'edit',
    by: 'tomas',
    when: '11:02 AM',
    before: 'Faulty items may be eligible for repair',
    after: 'If something arrives broken or fails within two years, we will repair it, replace it or refund you',
    why: 'Two years is the legal minimum. Better to say so.',
  },
};

type Seg = string | {ref: string};

interface Block {
  id: string;
  kind: 'title' | 'lede' | 'h2' | 'p' | 'li';
  section: string;
  segs: Seg[];
}

const BLOCKS: Block[] = [
  {id: 'b0', kind: 'title', section: 's0', segs: ['Returns and refunds']},
  {
    id: 'b1',
    kind: 'lede',
    section: 's0',
    segs: ['How to send something back to Aldermoor, and what happens after you do. This replaces the policy from March 2025.'],
  },
  {id: 'b2', kind: 'h2', section: 's1', segs: ['How long you have']},
  {id: 'b3', kind: 'p', section: 's1', segs: [{ref: 'e1'}, ', ', {ref: 'n1'}, '.', {ref: 'e2'}]},
  {id: 'b4', kind: 'p', section: 's1', segs: ['The piece should come back ', {ref: 'e3'}, '. Trying on a ring at home is fine. Wearing it to a wedding is not.']},
  {id: 'b5', kind: 'h2', section: 's2', segs: ['Sending it back']},
  {id: 'b6', kind: 'p', section: 's2', segs: ['Start a return from your order page and we will email you a label. ', {ref: 'e4'}, ' Postage is free in every country we ship to.']},
  {id: 'b7', kind: 'p', section: 's2', segs: ['We refund you ', {ref: 'e5'}, ' of the parcel reaching our workshop. The money goes to ', {ref: 'n2'}, '. ', {ref: 'e6'}]},
  {id: 'b8', kind: 'h2', section: 's3', segs: ['What we cannot take back']},
  {id: 'b9', kind: 'p', section: 's3', segs: ['For hygiene and because we cannot sell them again, ', {ref: 'e7'}, '.']},
  {id: 'b10', kind: 'h2', section: 's4', segs: ['When something is broken']},
  {id: 'b11', kind: 'p', section: 's4', segs: [{ref: 'e8'}, '. Send us a photo first so we can start on a replacement while yours is in the post.']},
];

const SECTIONS = [
  {id: 's1', name: 'How long you have'},
  {id: 's2', name: 'Sending it back'},
  {id: 's3', name: 'What we cannot take back'},
  {id: 's4', name: 'When something is broken'},
];

/** Every change and comment, in the order it is read. */
const ORDER: {id: string; section: string}[] = BLOCKS.flatMap(block =>
  block.segs.flatMap(seg => (typeof seg === 'string' ? [] : [{id: seg.ref, section: block.section}])),
);
const EDIT_IDS = ORDER.map(entry => entry.id).filter(id => ITEMS[id].kind === 'edit');

// ============= WORD DIFF =============

interface Piece {
  op: 'same' | 'del' | 'ins';
  text: string;
}

/** Longest common subsequence over words, with neighbours of one kind joined. */
function wordDiff(before: string, after: string): Piece[] {
  const words = /\\s*[\\p{L}\\p{N}'’-]+|\\s*[^\\s\\p{L}\\p{N}]/gu;
  const a = before.match(words) ?? [];
  const b = after.match(words) ?? [];
  const same = (i: number, j: number) => a[i].trim() === b[j].trim();
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = same(i, j) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const raw: Piece[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && same(i, j)) {
      raw.push({op: 'same', text: a[i]});
      i++;
      j++;
    } else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) {
      raw.push({op: 'del', text: a[i++]});
    } else {
      raw.push({op: 'ins', text: b[j++]});
    }
  }
  // A lone shared word between two changes reads as noise: fold it in.
  const folded: Piece[] = raw.flatMap((piece, index) =>
    piece.op === 'same' && raw[index - 1] && raw[index + 1] && raw[index - 1].op !== 'same' && raw[index + 1].op !== 'same'
      ? [
          {op: 'del' as const, text: piece.text},
          {op: 'ins' as const, text: piece.text},
        ]
      : [piece],
  );
  const out: Piece[] = [];
  let dels = '';
  let inss = '';
  const flush = () => {
    if (dels) out.push({op: 'del', text: dels});
    if (inss) out.push({op: 'ins', text: inss});
    dels = '';
    inss = '';
  };
  for (const piece of folded) {
    if (piece.op === 'del') dels += piece.text;
    else if (piece.op === 'ins') inss += piece.text;
    else {
      flush();
      const last = out[out.length - 1];
      if (last?.op === 'same') last.text += piece.text;
      else out.push({...piece});
    }
  }
  flush();
  return out;
}

const DIFFS: Record<string, Piece[]> = Object.fromEntries(
  EDIT_IDS.map(id => {
    const item = ITEMS[id] as Edit;
    return [id, wordDiff(item.before, item.after)];
  }),
);

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1F2A24, #EEF1EC)',
  '--color-text-accent': 'light-dark(#1F2A24, #EEF1EC)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1F1C)',
  '--color-background-body': 'light-dark(#EDEEEA, #131614)',
  '--color-background-surface': 'light-dark(#EDEEEA, #131614)',
  '--color-background-card': 'light-dark(#FFFFFF, #202522)',
  '--color-background-popover': 'light-dark(#FFFFFF, #202522)',
  '--color-text-secondary': 'light-dark(#5A635D, #A3ACA5)',
  '--color-border': 'light-dark(#D9DCD5, #313733)',
  '--ds-paper': 'light-dark(#FFFFFF, #1B1F1D)',
  '--ds-lift': 'light-dark(rgba(24, 32, 27, 0.1), rgba(0, 0, 0, 0.42))',
  '--ds-mara': 'light-dark(#B0322B, #FF9389)',
  '--ds-mara-soft': 'light-dark(#FCE6E3, #46221F)',
  '--ds-tomas': 'light-dark(#1D5FBF, #8CBBFF)',
  '--ds-tomas-soft': 'light-dark(#E1ECFC, #1D3150)',
  '--ds-priya': 'light-dark(#79611A, #E5C15A)',
  '--ds-priya-soft': 'light-dark(#F8EFD0, #3D341A)',
  '--ds-you': 'light-dark(#3F4A43, #C4CDC6)',
  '--ds-you-soft': 'light-dark(#E4E8E3, #2F3632)',
  '--ds-note': 'light-dark(#FFEFA8, #57490F)',
  '--ds-yes': 'light-dark(#1C7A4A, #6FD79F)',
  '--ds-track': 'light-dark(#D8DCD4, #323834)',
} as CSSProperties;

function inkOf(by: PersonId): CSSProperties {
  return {'--ink': \`var(--ds-\${by})\`, '--ink-soft': \`var(--ds-\${by}-soft)\`} as CSSProperties;
}

const DOCKED = '@media (max-width: 1079px)';
const NO_OUTLINE = '@media (max-width: 1279px)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = '"Newsreader", "Source Serif 4", "Iowan Old Style", Charter, Georgia, "Noto Serif", serif';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- header ----
  header: {display: 'flex', alignItems: 'center', flexWrap: {default: 'nowrap', [PHONE]: 'wrap'}, gap: 'var(--spacing-3)', rowGap: 10, minHeight: 36},
  title: {display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flexGrow: 1, flexBasis: {default: 0, [PHONE]: 'auto'}, width: {default: 'auto', [PHONE]: 'calc(100% - 190px)'}},
  titleWords: {minWidth: 0},
  docName: {fontSize: 16, lineHeight: '21px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  docNote: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  views: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  headEnd: {display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexGrow: {default: 1, [PHONE]: 0}, flexBasis: {default: 0, [PHONE]: 'auto'}},

  // ---- desk ----
  desk: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: {
      default: '200px minmax(0, 700px) 324px',
      [NO_OUTLINE]: 'minmax(0, 700px) 324px',
      [DOCKED]: 'minmax(0, 700px)',
    },
    columnGap: {default: 36, [NO_OUTLINE]: 28},
    justifyContent: 'center',
    alignItems: 'start',
    paddingBlockStart: {default: 28, [PHONE]: 0},
    paddingBlockEnd: {default: 80, [DOCKED]: 260},
    paddingInline: {default: 28, [PHONE]: 0},
    minHeight: '100%',
    boxSizing: 'border-box',
  },

  // ---- outline ----
  outline: {
    display: {default: 'block', [NO_OUTLINE]: 'none'},
    position: 'sticky',
    top: 28,
  },
  progress: {marginBlockEnd: 26},
  left: {fontSize: 32, lineHeight: '36px', fontWeight: 600, letterSpacing: '-0.03em'},
  leftWord: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  bar: {display: 'flex', gap: 2, height: 6, marginBlockStart: 12, borderRadius: 3, overflow: 'hidden', backgroundColor: 'var(--ds-track)'},
  barYes: {backgroundColor: 'var(--ds-yes)', transitionProperty: 'width', transitionDuration: '0.25s'},
  barNo: {backgroundColor: 'var(--color-text-secondary)', transitionProperty: 'width', transitionDuration: '0.25s'},
  outlineList: {margin: 0, padding: 0, listStyle: 'none'},
  outlineItem: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    width: 'calc(100% + 20px)',
    marginInline: -10,
    paddingBlock: 7,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 8,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  outlineName: {flexGrow: 1},
  outlineCount: {color: 'var(--color-text-secondary)'},
  outlineDone: {color: 'var(--ds-yes)', display: 'inline-flex', alignSelf: 'center'},

  // ---- paper ----
  paper: {
    boxSizing: 'border-box',
    minWidth: 0,
    paddingBlockStart: {default: 60, [PHONE]: 28},
    paddingBlockEnd: {default: 76, [PHONE]: 40},
    paddingInline: {default: 68, [PHONE]: 20},
    borderRadius: {default: 4, [PHONE]: 0},
    backgroundColor: 'var(--ds-paper)',
    boxShadow: {default: '0 1px 2px var(--ds-lift), 0 10px 36px var(--ds-lift)', [PHONE]: 'none'},
    fontFamily: SERIF,
  },
  docTitle: {margin: 0, fontFamily: SERIF, fontSize: {default: 40, [PHONE]: 32}, lineHeight: {default: '46px', [PHONE]: '38px'}, fontWeight: 600, letterSpacing: '-0.02em'},
  lede: {margin: 0, marginBlockStart: 12, fontSize: {default: 19, [PHONE]: 18}, lineHeight: {default: '29px', [PHONE]: '27px'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  h2: {margin: 0, marginBlockStart: 36, marginBlockEnd: 8, fontFamily: SERIF, fontSize: 23, lineHeight: '30px', fontWeight: 600, letterSpacing: '-0.01em', scrollMarginTop: 32},
  p: {margin: 0, marginBlockEnd: 14, fontSize: 18, lineHeight: '30px'},

  // ---- marks in the text ----
  mark: {
    borderRadius: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--ink)'},
    outlineOffset: 2,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    transitionProperty: 'background-color',
    transitionDuration: '0.12s',
  },
  markOn: {backgroundColor: 'var(--ink-soft)', boxShadow: '0 3px 0 var(--ink-soft), 0 -3px 0 var(--ink-soft)'},
  del: {color: 'var(--ink)', textDecorationLine: 'line-through', textDecorationThickness: '1px', opacity: 0.78},
  ins: {color: 'var(--ink)', textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px'},
  fresh: {
    animationName: {default: stylex.keyframes({from: {backgroundColor: 'var(--ds-you-soft)'}, to: {backgroundColor: 'transparent'}}), [REDUCED]: 'none'},
    animationDuration: '1.1s',
    borderRadius: 3,
  },
  noted: {backgroundColor: 'var(--ds-note)', boxShadow: '0 2px 0 var(--ds-note), 0 -2px 0 var(--ds-note)'},
  notedOn: {boxShadow: '0 -2px 0 var(--ds-note), 0 2px 0 var(--ds-note), 0 4px 0 var(--ink)'},

  // ---- margin ----
  margin: {display: {default: 'block', [DOCKED]: 'none'}, position: 'relative', minWidth: 0},
  slot: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    transitionProperty: {default: 'transform', [REDUCED]: 'none'},
    transitionDuration: '0.22s',
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
  },
  card: {
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    paddingBlock: 10,
    paddingInline: 14,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: '0.15s',
  },
  cardOn: {
    backgroundColor: 'var(--color-background-card)',
    boxShadow: '0 1px 2px var(--ds-lift), 0 8px 24px var(--ds-lift)',
    paddingBlock: 14,
    cursor: 'default',
  },
  who: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, lineHeight: '20px'},
  whoName: {fontWeight: 600, whiteSpace: 'nowrap'},
  whoWhen: {marginInlineStart: 'auto', color: 'var(--color-text-secondary)', fontSize: 13, whiteSpace: 'nowrap'},
  gist: {
    margin: 0,
    marginBlockStart: 5,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
  },
  swap: {margin: 0, marginBlockStart: 10, fontFamily: SERIF, fontSize: 15.5, lineHeight: '23px', textWrap: 'pretty'},
  why: {margin: 0, marginBlockStart: 8, fontSize: 14, lineHeight: '20px', textWrap: 'pretty'},
  acts: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 13},
  replies: {display: 'flex', flexDirection: 'column', gap: 12, margin: 0, marginBlockStart: 14, padding: 0, listStyle: 'none'},
  replyBox: {display: 'flex', alignItems: 'center', gap: 6, marginBlockStart: 13},
  replyInput: {flexGrow: 1, flexBasis: 0, minWidth: 0},
  replyAct: {flexShrink: 0},

  face: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    flexShrink: 0,
    borderRadius: 12,
    backgroundColor: 'var(--ink)',
    color: 'var(--ds-paper)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.01em',
  },
  faceBig: {width: 28, height: 28, borderRadius: 14, fontSize: 11},

  // ---- reviewers ----
  people: {display: 'flex', flexDirection: 'column', gap: 1, marginBlockEnd: 28},
  person: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: 'calc(100% + 20px)',
    marginInline: -10,
    paddingBlock: 6,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '19px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  personOn: {backgroundColor: {default: 'var(--ink-soft)', ':hover': 'var(--ink-soft)'}},
  personRole: {display: 'block', fontSize: 13, lineHeight: '17px', color: 'var(--color-text-secondary)'},
  personLeft: {marginInlineStart: 'auto', color: 'var(--color-text-secondary)'},
  dim: {opacity: 0.35},
  keys: {display: 'flex', flexDirection: 'column', gap: 7, marginBlockStart: 28, fontSize: 13, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  keyRow: {display: 'flex', alignItems: 'center', gap: 6},

  settled: {paddingInline: 14},
  settledLine: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 600, letterSpacing: '-0.01em'},

  // ---- dock ----
  dock: {
    display: {default: 'none', [DOCKED]: 'block'},
    position: 'absolute',
    insetInline: 0,
    bottom: 0,
    zIndex: 3,
    paddingBlockStart: 14,
    paddingBlockEnd: 18,
    paddingInline: {default: 24, [PHONE]: 16},
    backgroundColor: 'var(--color-background-card)',
    boxShadow: '0 -1px 0 var(--color-border), 0 -12px 32px var(--ds-lift)',
  },
  dockIn: {maxWidth: 652, marginInline: 'auto'},
  dockTop: {display: 'flex', alignItems: 'center', gap: 4, marginBlockEnd: 6, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  dockCount: {marginInlineEnd: 'auto'},
  frame: {position: 'relative', height: '100%'},
  scroller: {height: '100%', overflowY: 'auto', overflowX: 'hidden'},
});

// ============= PIECES =============

function DocMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="30" height="30" rx="8" fill="var(--color-accent)" />
      <path d="M8.5 10h13M8.5 15h6" stroke="var(--color-on-accent)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.5 20.4c2-1.7 3.2-1.7 4.6 0s2.6 1.7 4.2 0 2.6-1.7 4.2 0" fill="none" stroke="#F07F6E" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function Face({by, isBig = false}: {by: PersonId; isBig?: boolean}) {
  return (
    <span {...stylex.props(s.face, isBig && s.faceBig)} style={inkOf(by)} aria-hidden="true">
      {by === 'you' ? 'Y' : PEOPLE[by].initials}
    </span>
  );
}

/** The space before a word stays outside the mark, so lines start clean. */
function leadOf(text: string): string {
  return text.slice(0, text.length - text.trimStart().length);
}

function DiffWords({pieces}: {pieces: Piece[]}) {
  return (
    <>
      {pieces.map((piece, index) =>
        piece.op === 'same' ? (
          <Fragment key={index}>{piece.text}</Fragment>
        ) : piece.op === 'del' ? (
          <Fragment key={index}>
            {leadOf(piece.text)}
            <del {...stylex.props(s.del)}>{piece.text.trimStart()}</del>
          </Fragment>
        ) : (
          <Fragment key={index}>
            {leadOf(piece.text) || (pieces[index - 1]?.op === 'del' ? ' ' : '')}
            <ins {...stylex.props(s.ins)}>{piece.text.trimStart()}</ins>
          </Fragment>
        ),
      )}
    </>
  );
}

function gistOf(item: Edit): string {
  if (!item.before) return \`Add “\${item.after.trim()}”\`;
  if (!item.after) return \`Delete “\${item.before.trim()}”\`;
  return \`“\${item.after.trim()}”\`;
}

interface CardProps {
  id: string;
  isOpen: boolean;
  replies: Note['replies'];
  onDecide: (id: string, verdict: Verdict) => void;
  onResolve: (id: string) => void;
  onReply: (id: string, body: string) => void;
}

function CardBody({id, isOpen, replies, onDecide, onResolve, onReply}: CardProps) {
  const [draft, setDraft] = useState('');
  const item = ITEMS[id];
  const send = () => {
    if (!draft.trim()) return;
    onReply(id, draft.trim());
    setDraft('');
  };
  return (
    <div style={inkOf(item.by)}>
      <div {...stylex.props(s.who)}>
        <Face by={item.by} />
        <span {...stylex.props(s.whoName)}>{PEOPLE[item.by].name}</span>
        <span {...stylex.props(s.whoWhen)}>{item.when}</span>
      </div>
      {!isOpen ? (
        <p {...stylex.props(s.gist)}>{item.kind === 'edit' ? gistOf(item) : item.body}</p>
      ) : item.kind === 'edit' ? (
        <>
          <p {...stylex.props(s.swap)}>
            <DiffWords pieces={DIFFS[id]} />
          </p>
          <p {...stylex.props(s.why)}>{item.why}</p>
          <div {...stylex.props(s.acts)}>
            <Button label="Accept" variant="primary" icon={<Icon icon={CheckIcon} size="sm" />} onClick={() => onDecide(id, 'accepted')} />
            <Button label="Reject" variant="ghost" onClick={() => onDecide(id, 'rejected')} />
          </div>
        </>
      ) : (
        <>
          <p {...stylex.props(s.why)}>{item.body}</p>
          {replies.length > 0 && (
            <ul {...stylex.props(s.replies)}>
              {replies.map((reply, index) => (
                <li key={index}>
                  <div {...stylex.props(s.who)}>
                    <Face by={reply.by} />
                    <span {...stylex.props(s.whoName)}>{PEOPLE[reply.by].name}</span>
                    <span {...stylex.props(s.whoWhen)}>{reply.when}</span>
                  </div>
                  <p {...stylex.props(s.why)} style={{marginBlockStart: 4}}>
                    {reply.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div {...stylex.props(s.replyBox)}>
            <div {...stylex.props(s.replyInput)}>
              <TextInput label="Reply" isLabelHidden placeholder="Reply" value={draft} onChange={setDraft} onEnter={send} width="100%" />
            </div>
            {draft.trim() ? (
              <IconButton label="Send reply" xstyle={s.replyAct} variant="primary" icon={<Icon icon={ArrowUpIcon} size="sm" />} onClick={send} />
            ) : (
              <Button label="Resolve" xstyle={s.replyAct} variant="secondary" onClick={() => onResolve(id)} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============= MARGIN PLACEMENT =============

const GAP = 8;

/**
 * Put every card level with its words. The open card always wins its spot;
 * cards above it are pushed up and cards below it are pushed down.
 */
function placeCards(ids: string[], wants: Record<string, number>, heights: Record<string, number>, openId: string | null): Record<string, number> {
  const top: Record<string, number> = {};
  const openAt = openId ? ids.indexOf(openId) : -1;
  const roomAbove = ids.slice(0, Math.max(openAt, 0)).reduce((sum, id) => sum + (heights[id] ?? 60) + GAP, 0);
  let cursor = 0;
  if (openAt >= 0 && openId) {
    top[openId] = Math.max(wants[openId] ?? 0, roomAbove);
    let ceiling = top[openId];
    for (let i = openAt - 1; i >= 0; i--) {
      const id = ids[i];
      const roomLeft = ids.slice(0, i).reduce((sum, other) => sum + (heights[other] ?? 60) + GAP, 0);
      top[id] = Math.max(roomLeft, Math.min(wants[id] ?? 0, ceiling - GAP - (heights[id] ?? 60)));
      ceiling = top[id];
    }
    cursor = top[openId] + (heights[openId] ?? 120) + GAP;
  }
  for (let i = openAt + 1; i < ids.length; i++) {
    const id = ids[i];
    top[id] = Math.max(wants[id] ?? 0, cursor);
    cursor = top[id] + (heights[id] ?? 60) + GAP;
  }
  return top;
}

// ============= PAGE =============

interface Moment {
  verdicts: Record<string, Verdict>;
  resolved: string[];
}

const START: Moment = {verdicts: {}, resolved: []};

export default function DocSuggestionReview() {
  const isDocked = useMediaQuery('(max-width: 1079px)');
  const isPhone = useMediaQuery('(max-width: 640px)');
  const hasOutline = useMediaQuery('(min-width: 1280px)');
  const [past, setPast] = useState<Moment[]>([]);
  const [now, setNow] = useState<Moment>(START);
  const [view, setView] = useState<View>('changes');
  const [openId, setOpenId] = useState<string | null>('e1');
  const [only, setOnly] = useState<PersonId | null>(null);
  const [added, setAdded] = useState<Record<string, Note['replies']>>({});
  const [tops, setTops] = useState<Record<string, number>>({});

  const marks = useRef(new Map<string, HTMLElement>());
  const cards = useRef(new Map<string, HTMLElement>());
  const marginRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLElement>(null);

  const isLive = useCallback((id: string, at: Moment = now) => (ITEMS[id].kind === 'edit' ? !at.verdicts[id] : !at.resolved.includes(id)), [now]);
  const live = useMemo(() => ORDER.map(entry => entry.id).filter(id => isLive(id) && (!only || ITEMS[id].by === only)), [isLive, only]);
  const pending = EDIT_IDS.filter(id => isLive(id));
  const batch = pending.filter(id => !only || ITEMS[id].by === only);
  const accepted = EDIT_IDS.filter(id => now.verdicts[id] === 'accepted').length;
  const rejected = EDIT_IDS.length - pending.length - accepted;
  const openLive = openId && live.includes(openId) ? openId : null;

  const commit = useCallback(
    (next: Moment) => {
      setPast(list => [...list, now]);
      setNow(next);
    },
    [now],
  );

  const goTo = useCallback((id: string | null) => {
    setOpenId(id);
    if (id) marks.current.get(id)?.scrollIntoView({block: 'center', behavior: 'smooth'});
  }, []);

  const nextAfter = useCallback(
    (id: string): string | null => {
      const at = live.indexOf(id);
      return live[at + 1] ?? live[at - 1] ?? null;
    },
    [live],
  );

  const decide = useCallback(
    (id: string, verdict: Verdict) => {
      const next = nextAfter(id);
      commit({...now, verdicts: {...now.verdicts, [id]: verdict}});
      goTo(next);
    },
    [commit, goTo, nextAfter, now],
  );

  const resolve = useCallback(
    (id: string) => {
      const next = nextAfter(id);
      commit({...now, resolved: [...now.resolved, id]});
      goTo(next);
    },
    [commit, goTo, nextAfter, now],
  );

  const acceptAll = () => {
    const verdicts = {...now.verdicts};
    for (const id of batch) verdicts[id] = 'accepted';
    commit({...now, verdicts});
  };

  const undo = useCallback(() => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    const back = ORDER.find(entry => isLive(entry.id, last) && !isLive(entry.id));
    setNow(last);
    if (back) setOpenId(back.id);
  }, [isLive, past]);

  const reply = (id: string, body: string) => setAdded(map => ({...map, [id]: [...(map[id] ?? []), {by: 'you', when: 'Now', body}]}));
  const repliesOf = (id: string): Note['replies'] => {
    const item = ITEMS[id];
    return item.kind === 'note' ? [...item.replies, ...(added[id] ?? [])] : [];
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || /^(INPUT|TEXTAREA)$/.test(target.tagName)) return;
      const at = openLive ? live.indexOf(openLive) : -1;
      if (event.key === 'j') goTo(live[Math.min(at + 1, live.length - 1)] ?? null);
      else if (event.key === 'k') goTo(live[Math.max(at - 1, 0)] ?? null);
      else if (event.key === 'u') undo();
      else if (openLive && ITEMS[openLive].kind === 'edit' && event.key === 'a') decide(openLive, 'accepted');
      else if (openLive && ITEMS[openLive].kind === 'edit' && event.key === 'r') decide(openLive, 'rejected');
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [decide, goTo, live, openLive, undo]);

  // Measure where the words are and how tall the cards are, then lay them out.
  useLayoutEffect(() => {
    const margin = marginRef.current;
    if (!margin || isDocked || view !== 'changes') return undefined;
    const lay = () => {
      const base = margin.getBoundingClientRect().top;
      const wants: Record<string, number> = {};
      const heights: Record<string, number> = {};
      for (const id of live) {
        const mark = marks.current.get(id);
        const card = cards.current.get(id);
        if (mark) wants[id] = Math.round((mark.getClientRects()[0]?.top ?? base) - base - 8);
        if (card) heights[id] = card.offsetHeight;
      }
      const next = placeCards(live, wants, heights, openLive);
      setTops(prev => (live.every(id => prev[id] === next[id]) ? prev : next));
    };
    lay();
    const watcher = new ResizeObserver(lay);
    if (paperRef.current) watcher.observe(paperRef.current);
    for (const card of cards.current.values()) watcher.observe(card);
    return () => watcher.disconnect();
  }, [isDocked, live, openLive, view, added]);

  const renderSeg = (seg: Seg, index: number): ReactNode => {
    if (typeof seg === 'string') return <Fragment key={index}>{seg}</Fragment>;
    const id = seg.ref;
    const item = ITEMS[id];
    if (item.kind === 'note') {
      if (view !== 'changes' || !isLive(id)) return <Fragment key={index}>{item.text}</Fragment>;
      const isOn = openLive === id;
      return (
        <span
          key={index}
          ref={el => {
            if (el) marks.current.set(id, el);
            else marks.current.delete(id);
          }}
          role="button"
          tabIndex={0}
          aria-label={\`\${item.text}. Comment by \${PEOPLE[item.by].name}\`}
          onClick={() => setOpenId(id)}
          onKeyDown={event => event.key === 'Enter' && setOpenId(id)}
          {...stylex.props(s.mark, s.noted, isOn && s.notedOn)}
          style={inkOf(item.by)}>
          {item.text}
        </span>
      );
    }
    const verdict = now.verdicts[id];
    if (view === 'original') return <Fragment key={index}>{item.before}</Fragment>;
    if (view === 'final') return <Fragment key={index}>{verdict === 'rejected' ? item.before : item.after}</Fragment>;
    if (verdict) {
      return (
        <span key={\`\${index}-\${verdict}\`} {...stylex.props(s.fresh)}>
          {verdict === 'accepted' ? item.after : item.before}
        </span>
      );
    }
    const isOn = openLive === id;
    const isDim = Boolean(only) && item.by !== only;
    return (
      <span
        key={index}
        ref={el => {
          if (el) marks.current.set(id, el);
          else marks.current.delete(id);
        }}
        role="button"
        tabIndex={0}
        aria-label={\`Change by \${PEOPLE[item.by].name}\`}
        onClick={() => {
          if (isDim) setOnly(null);
          setOpenId(id);
        }}
        onKeyDown={event => event.key === 'Enter' && setOpenId(id)}
        {...stylex.props(s.mark, isOn && s.markOn, isDim && s.dim)}
        style={inkOf(item.by)}>
        <DiffWords pieces={DIFFS[id]} />
      </span>
    );
  };

  const renderBlock = (block: Block): ReactNode => {
    const words = block.segs.map(renderSeg);
    if (block.kind === 'title') return <h1 key={block.id} {...stylex.props(s.docTitle)}>{words}</h1>;
    if (block.kind === 'lede') return <p key={block.id} {...stylex.props(s.lede)}>{words}</p>;
    if (block.kind === 'h2') return <h2 key={block.id} id={\`ds-\${block.section}\`} {...stylex.props(s.h2)}>{words}</h2>;
    return <p key={block.id} {...stylex.props(s.p)}>{words}</p>;
  };

  const dockId = openLive ?? live[0] ?? null;
  const dockAt = dockId ? live.indexOf(dockId) : -1;
  const settledWords = \`\${accepted} accepted, \${rejected} rejected\`;
  const acceptLabel = batch.length === 1 ? 'Accept 1' : \`Accept all \${batch.length}\`;

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.title)}>
                <DocMark />
                <div {...stylex.props(s.titleWords)}>
                  <Heading level={1} xstyle={s.docName}>
                    Returns policy 2027
                  </Heading>
                  <div {...stylex.props(s.docNote)}>{pending.length === 0 ? settledWords : hasOutline ? 'Draft 3, shared with 3 people' : \`\${pending.length} changes to review\`}</div>
                </div>
              </div>
              <div {...stylex.props(s.views)}>
                <SegmentedControl label="View" value={view} onChange={value => setView(value as View)} layout={isPhone ? 'fill' : 'hug'}>
                  <SegmentedControlItem value="changes" label="Changes" />
                  <SegmentedControlItem value="original" label="Original" />
                  <SegmentedControlItem value="final" label="Final" />
                </SegmentedControl>
              </div>
              <div {...stylex.props(s.headEnd)}>
                <IconButton label="Undo" tooltip="Undo" variant="ghost" isDisabled={past.length === 0} icon={<Icon icon={Undo2Icon} size="sm" />} onClick={undo} />
                {batch.length > 0 ? (
                  <Button label={acceptLabel} variant="primary" onClick={acceptAll} />
                ) : (
                  <Button label="Read final" variant="primary" onClick={() => setView('final')} />
                )}
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.frame)}>
              <div {...stylex.props(s.scroller)}>
                <div {...stylex.props(s.desk)}>
                  <nav {...stylex.props(s.outline)} aria-label="Outline">
                    <div {...stylex.props(s.progress)}>
                      <div {...stylex.props(s.left)}>{pending.length}</div>
                      <div {...stylex.props(s.leftWord)}>{pending.length === 0 ? settledWords : \`of \${EDIT_IDS.length} changes left\`}</div>
                      <div {...stylex.props(s.bar)}>
                        <span {...stylex.props(s.barYes)} style={{width: \`\${(accepted / EDIT_IDS.length) * 100}%\`}} />
                        <span {...stylex.props(s.barNo)} style={{width: \`\${(rejected / EDIT_IDS.length) * 100}%\`}} />
                      </div>
                    </div>
                    <div {...stylex.props(s.people)}>
                      {REVIEWERS.map(by => {
                        const count = pending.filter(id => ITEMS[id].by === by).length;
                        const isOn = only === by;
                        return (
                          <button
                            key={by}
                            type="button"
                            aria-pressed={isOn}
                            onClick={() => setOnly(isOn ? null : by)}
                            {...stylex.props(s.person, isOn && s.personOn)}
                            style={inkOf(by)}>
                            <Face by={by} isBig />
                            <span>
                              {PEOPLE[by].name}
                              <span {...stylex.props(s.personRole)}>{PEOPLE[by].role}</span>
                            </span>
                            <span {...stylex.props(s.personLeft)}>{count}</span>
                          </button>
                        );
                      })}
                    </div>
                    <ul {...stylex.props(s.outlineList)}>
                      {SECTIONS.map(section => {
                        const count = ORDER.filter(entry => entry.section === section.id && isLive(entry.id)).length;
                        return (
                          <li key={section.id}>
                            <button
                              type="button"
                              onClick={() => document.getElementById(\`ds-\${section.id}\`)?.scrollIntoView({block: 'start', behavior: 'smooth'})}
                              {...stylex.props(s.outlineItem)}>
                              <span {...stylex.props(s.outlineName)}>{section.name}</span>
                              {count > 0 ? (
                                <span {...stylex.props(s.outlineCount)}>{count}</span>
                              ) : (
                                <span {...stylex.props(s.outlineDone)}>
                                  <Icon icon={CheckIcon} size="xsm" color="inherit" />
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <div {...stylex.props(s.keys)}>
                      <span {...stylex.props(s.keyRow)}>
                        <Kbd keys="j" /> <Kbd keys="k" /> next, previous
                      </span>
                      <span {...stylex.props(s.keyRow)}>
                        <Kbd keys="a" /> <Kbd keys="r" /> accept, reject
                      </span>
                    </div>
                  </nav>

                  <article ref={paperRef} {...stylex.props(s.paper)}>
                    {BLOCKS.map(renderBlock)}
                  </article>

                  <div ref={marginRef} {...stylex.props(s.margin)}>
                    {view === 'changes' &&
                      !isDocked &&
                      live.map(id => {
                        const isOpen = openLive === id;
                        return (
                          <div
                            key={id}
                            ref={el => {
                              if (el) cards.current.set(id, el);
                              else cards.current.delete(id);
                            }}
                            {...stylex.props(s.slot)}
                            style={{transform: \`translateY(\${tops[id] ?? 0}px)\`, visibility: tops[id] === undefined ? 'hidden' : undefined, zIndex: isOpen ? 1 : 0}}>
                            <div
                              role={isOpen ? undefined : 'button'}
                              tabIndex={isOpen ? undefined : 0}
                              onClick={isOpen ? undefined : () => goTo(id)}
                              onKeyDown={isOpen ? undefined : event => event.key === 'Enter' && goTo(id)}
                              {...stylex.props(s.card, isOpen && s.cardOn)}>
                              <CardBody id={id} isOpen={isOpen} replies={repliesOf(id)} onDecide={decide} onResolve={resolve} onReply={reply} />
                            </div>
                          </div>
                        );
                      })}
                    {view === 'changes' && live.length === 0 && (
                      <div {...stylex.props(s.settled)}>
                        <p {...stylex.props(s.settledLine)}>{only && pending.length > 0 ? \`Nothing left from \${PEOPLE[only].name}\` : 'Every change is settled'}</p>
                        <div {...stylex.props(s.acts)}>
                          {only && pending.length > 0 ? (
                            <Button label="Show everyone" variant="secondary" onClick={() => setOnly(null)} />
                          ) : (
                            <Button label="Undo last" variant="secondary" isDisabled={past.length === 0} onClick={undo} />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {isDocked && view === 'changes' && (
                <div {...stylex.props(s.dock)}>
                  <div {...stylex.props(s.dockIn)}>
                    {dockId ? (
                      <>
                        <div {...stylex.props(s.dockTop)}>
                          <span {...stylex.props(s.dockCount)}>
                            {dockAt + 1} of {live.length}
                          </span>
                          <IconButton label="Previous" variant="ghost" isDisabled={dockAt <= 0} icon={<Icon icon={ChevronUpIcon} size="sm" />} onClick={() => goTo(live[dockAt - 1])} />
                          <IconButton label="Next" variant="ghost" isDisabled={dockAt >= live.length - 1} icon={<Icon icon={ChevronDownIcon} size="sm" />} onClick={() => goTo(live[dockAt + 1])} />
                        </div>
                        <CardBody key={dockId} id={dockId} isOpen replies={repliesOf(dockId)} onDecide={decide} onResolve={resolve} onReply={reply} />
                      </>
                    ) : (
                      <div {...stylex.props(s.who)}>
                        <span {...stylex.props(s.whoName)}>Every change is settled</span>
                        <span {...stylex.props(s.whoWhen)}>{settledWords}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};