var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Public Comment Moderation: a city clerk reads the mail before a hearing.
 *
 * Frame: LayoutHeader (mark, hearing, what's left) | LayoutPanel start 300: the
 * docket, each item with how people lean | LayoutContent: the item, a dot for
 * every letter by side, then the letters | LayoutPanel end 460: one letter, its
 * private details, and publish or hold.
 *
 * Letters from the same campaign arrive as one row and one decision. Counting
 * them once instead of one by one changes the tally in place. Phone numbers and
 * emails must be hidden before a letter can go public.
 *
 * Responsive contract:
 * - >=1200px: docket, letters and letter side by side.
 * - <1200px: a letter opens as its own page, with Back.
 * - <760px: the docket becomes a menu above the letters.
 *
 * Container policy: rows and rules only.
 *
 * Color policy: tokens plus city green. Blue is for, orange is against and gray
 * is undecided in every chart, always with the word.
 *
 * Fixture policy: written letters, fixed dates, no clock.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {ArrowLeftIcon, EyeOffIcon} from 'lucide-react';

// ============= LETTERS =============

type Side = 'for' | 'unsure' | 'against';
type Status = 'new' | 'public' | 'held';

interface Letter {
  id: string;
  item: string;
  /** Whoever wrote it, or the campaign that did. */
  from: string;
  where: string;
  side: Side;
  /** Private details sit in double brackets: [[phone:555-0142]]. */
  text: string;
  status: Status;
  /** Everyone who sent the same letter. */
  signers?: string[];
  /** Lines some signers added on top. */
  added?: {who: string; text: string}[];
  reason?: string;
}

interface DocketItem {
  id: string;
  number: string;
  name: string;
  about: string;
}

const DOCKET: DocketItem[] = [
  {id: 'larch', number: '7', name: 'Apartments at 400 Larch Street', about: 'A four-story building with 62 homes and a corner shop, on the old lumber yard.'},
  {id: 'mill', number: '4', name: 'Crosswalk on Mill Road', about: 'A raised crosswalk with lights between the school and the park.'},
  {id: 'library', number: '9', name: 'Longer library hours', about: 'Keep the main library open until 9 PM on weekdays.'},
];

const CAMPAIGN_AGAINST = ['Ada Finch', 'Bill Moreau', 'Carla Dietz', 'Don Abbott', 'Elise Grant', 'Frank Osman', 'Gina Pratt', 'Hal Whitney', 'Irene Sokol', 'Jack Tully', 'Kay Lindgren', 'Leo Marsh', 'Mona Reyes', 'Ned Farrow', 'Olive Quinn', 'Paul Strand', 'Rita Vance', 'Sid Holloway'];
const CAMPAIGN_FOR = ['Amir Haddad', 'Beth Cho', 'Cy Rowan', 'Dina Patel', 'Eli Ward', 'Fay Nguyen', 'Gabe Ortiz'];

const LETTERS: Letter[] = [
  {
    id: 'pruitt',
    item: 'larch',
    from: 'Joan Pruitt',
    where: 'Larch Street',
    side: 'against',
    status: 'new',
    text: 'I have lived at [[address:388 Larch Street]] for 31 years, right next to the lumber yard. Four stories will put my kitchen in the dark from noon on. The drawings show a wall eight feet from my fence.\\n\\nTwo stories, or set it back twenty feet, and I will bring a pie to the opening. Call me and I will show you the shadow myself: [[phone:555-0142]].',
  },
  {
    id: 'save',
    item: 'larch',
    from: 'Save Larch Street',
    where: 'Form letter',
    side: 'against',
    status: 'new',
    text: 'Please vote no on item 7. Larch Street was built for houses, not a four-story block. Parking is full by six in the evening, and the school on Fern is over its limit. Ask the builder to come back with something that fits.',
    signers: CAMPAIGN_AGAINST,
    added: [
      {who: 'Hal Whitney', text: 'I counted 41 cars parked on one block last Sunday.'},
      {who: 'Mona Reyes', text: 'My daughter’s class at Fern already has 29 kids.'},
    ],
  },
  {
    id: 'castillo',
    item: 'larch',
    from: 'Wren Castillo',
    where: 'Mill Road',
    side: 'for',
    status: 'new',
    text: 'I teach third grade here and I can’t afford to live here. Most of my coworkers drive forty minutes. Sixty-two homes on an empty lot, a block from the bus, is the easiest yes this council will get all year.\\n\\nReach me at [[email:wren.c@mailbox.test]] if you want a teacher to say so out loud on Tuesday.',
  },
  {
    id: 'homes',
    item: 'larch',
    from: 'Homes for Alder Glen',
    where: 'Form letter',
    side: 'for',
    status: 'new',
    text: 'Please vote yes on item 7. The people who fix our roads, teach our kids and staff our clinic should be able to live in town. The lumber yard has sat empty for nine years. Let’s put homes on it.',
    signers: CAMPAIGN_FOR,
    added: [{who: 'Beth Cho', text: 'I’m a nurse at the clinic and I sleep in a friend’s spare room.'}],
  },
  {
    id: 'dietrich',
    item: 'larch',
    from: 'Sam Dietrich',
    where: 'Fern Avenue',
    side: 'unsure',
    status: 'new',
    text: 'I want more homes, and I want to know where the water goes. My son [[child:Oskar]] and I bailed out our basement twice last spring. The lumber yard is gravel now. It will be a roof and a parking lot.\\n\\nIs there a drain plan? If there is, I’m a yes.',
  },
  {
    id: 'vogel',
    item: 'larch',
    from: 'Martin Vogel',
    where: 'Birch Court',
    side: 'against',
    status: 'new',
    text: 'The council never listens. The planning director is a [[insult:lying crook]] and everyone knows it. That said, the traffic study was done in July, when school is out. Do it again in October and publish the numbers.',
  },
  {
    id: 'amadi',
    item: 'larch',
    from: 'Grace Amadi',
    where: 'Larch Street',
    side: 'for',
    status: 'new',
    text: 'I run the hardware store across from the lot. More neighbors means more customers, and the corner shop would finally give us two lit windows on that block after dark. Please keep the big maple on the corner.',
  },
  {
    id: 'crypto',
    item: 'larch',
    from: 'Best Roof Deals',
    where: 'Out of town',
    side: 'unsure',
    status: 'held',
    reason: 'Not about this item',
    text: 'New building? New roof! Get 20% off when you mention this meeting. Write to [[email:deals@roofs.test]] today.',
  },
  {id: 'hollis', item: 'larch', from: 'Ruth Hollis', where: 'Dogwood Lane', side: 'for', status: 'public', text: 'My mother grew up in an apartment over a shop and turned out fine. Build it.'},
  {id: 'tanner', item: 'larch', from: 'Greg Tanner', where: 'Fern Avenue', side: 'against', status: 'public', text: 'There is one way in and one way out of Fern. Add a second exit before you add 62 homes.'},
  {id: 'lim', item: 'larch', from: 'Sora Lim', where: 'Mill Road', side: 'for', status: 'public', text: 'I’m 24 and I grew up here. I would like to stay.'},
  {id: 'barros', item: 'larch', from: 'Tiago Barros', where: 'Elm Street', side: 'for', status: 'public', text: 'Yes, and please make ten of them affordable instead of six.'},
  {id: 'kemp', item: 'larch', from: 'Doris Kemp', where: 'Larch Street', side: 'unsure', status: 'public', text: 'What happens to the bus stop during construction? I don’t drive.'},
  {id: 'shaw', item: 'larch', from: 'Owen Shaw', where: 'Birch Court', side: 'for', status: 'public', text: 'The rats in that lot have had nine good years. Time’s up.'},

  {id: 'nadeau', item: 'mill', from: 'Claire Nadeau', where: 'Mill Road', side: 'for', status: 'new', text: 'My daughter [[child:Inès]] crosses here every morning at 7:50. Last week a truck stopped with its bumper over the paint. Lights, please, before September.'},
  {id: 'boyd', item: 'mill', from: 'Curtis Boyd', where: 'Quarry Road', side: 'against', status: 'new', text: 'I drive the plow. A raised crosswalk catches the blade. Paint it, light it, but keep it flat. I’m at [[phone:555-0177]] if the engineer wants to ride along.'},
  {id: 'ptg', item: 'mill', from: 'Alder School parents', where: 'Form letter', side: 'for', status: 'new', text: 'Please approve the Mill Road crosswalk. Two hundred kids walk to school, and most of them cross right there.', signers: ['Anya Petrov', 'Ben Lowe', 'Cora Diaz', 'Dov Stern', 'Ema Sato', 'Finn Byrne', 'Gwen Ali', 'Hugo Lam', 'Isla Roy', 'Jude Kerr', 'Kim Vo']},
  {id: 'ferro', item: 'mill', from: 'Nina Ferro', where: 'Mill Road', side: 'for', status: 'public', text: 'I’m 78. I would like more than eleven seconds.'},

  {id: 'okoye', item: 'library', from: 'Ben Okoye', where: 'Elm Street', side: 'for', status: 'new', text: 'I study for my nursing exam in my car after the library closes at six. I would rather do it at a table.'},
  {id: 'lund', item: 'library', from: 'Astrid Lund', where: 'Dogwood Lane', side: 'unsure', status: 'new', text: 'Lovely idea. Who locks up? The staff are stretched already. My sister works there, her number is [[phone:555-0120]], ask her.'},
  {id: 'weiss', item: 'library', from: 'Jonah Weiss', where: 'Birch Court', side: 'for', status: 'public', text: 'Yes. And fix the heater in the reading room while you’re there.'},
];

type Detail = 'address' | 'phone' | 'email' | 'child' | 'insult';

const DETAIL_WORDS: Record<Detail, string> = {address: 'Home address', phone: 'Phone number', email: 'Email', child: 'Child’s name', insult: 'Insult'};
const MUST_HIDE: Detail[] = ['phone', 'email'];

interface Piece {
  text: string;
  detail: Detail | null;
  key: string;
}

function piecesOf(letter: Letter): Piece[] {
  return letter.text.split(/(\\[\\[\\w+:[^\\]]+\\]\\])/).map((part, i) => {
    const match = /^\\[\\[(\\w+):([^\\]]+)\\]\\]$/.exec(part);
    return {key: \`\${letter.id}-\${i}\`, text: match ? match[2] : part, detail: match ? (match[1] as Detail) : null};
  });
}

const plain = (letter: Letter) => piecesOf(letter).map(piece => piece.text).join('');
const sizeOf = (letter: Letter) => letter.signers?.length ?? 1;
const REASONS = ['Not about this item', 'Threatens someone', 'Sent twice'];

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#1E6641, #7FD3A5)',
  '--color-text-accent': 'light-dark(#1E6641, #7FD3A5)',
  '--color-on-accent': 'light-dark(#FFFFFF, #07281A)',
  '--color-accent-muted': 'light-dark(#EAF3ED, #1B2E24)',
  '--color-background-body': 'light-dark(#FFFFFF, #121513)',
  '--color-background-surface': 'light-dark(#FFFFFF, #121513)',
  '--color-text-secondary': 'light-dark(#5A645E, #A3AEA7)',
  '--for': 'light-dark(#2563B8, #83B5F7)',
  '--unsure': 'light-dark(#66706A, #9CA6A1)',
  '--against': 'light-dark(#C4541A, #F79C68)',
  '--flag': 'light-dark(#FFF0B8, #4A3D12)',
  '--flag-line': 'light-dark(#B98900, #E3B93C)',
  '--ink': 'light-dark(#1A1D1B, #000000)',
  '--ink-edge': 'light-dark(#1A1D1B, #5C6660)',
} as CSSProperties;

const NO_END = '@media (max-width: 1199px)';
const PHONE = '@media (max-width: 759px)';
const STILL = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {display: 'flex', alignItems: 'center', columnGap: 12, minHeight: 36},
  headerWords: {display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, minWidth: 0},
  title: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sideColor: (color: string) => ({color}),
  fill: (color: string) => ({backgroundColor: color}),

  // ---- docket ----
  docketTitle: {fontSize: 16, lineHeight: '22px', paddingInline: 20, paddingBlockStart: 18, paddingBlockEnd: 8},
  docket: {margin: 0, padding: 0, paddingInline: 8, listStyle: 'none'},
  docketRow: {
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr)',
    columnGap: 8,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 12,
    paddingBlock: 12,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  docketOn: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  docketNumber: {fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  strong: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  lean: {display: 'flex', gap: 2, height: 6, marginBlockStart: 8, marginBlockEnd: 6, borderRadius: 3, overflow: 'hidden'},
  leanPart: {height: 6, transitionProperty: 'flex-grow', transitionDuration: {default: '240ms', [STILL]: '0ms'}},
  leanGrow: (grow: number) => ({flexGrow: grow}),

  // ---- item ----
  item: {maxWidth: 780, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 28, [PHONE]: 16}, paddingBlockStart: 22, paddingBlockEnd: 32},
  pick: {marginBlockEnd: 16},
  itemTitle: {fontSize: 24, lineHeight: '30px', letterSpacing: '-0.02em', textWrap: 'balance'},
  about: {margin: 0, marginBlockStart: 4, maxWidth: 560, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  tally: {display: 'flex', flexWrap: 'wrap', columnGap: 36, rowGap: 18, marginBlockStart: 22},
  count: {display: 'flex', alignItems: 'baseline', gap: 7, marginBlockEnd: 8, fontSize: 15, lineHeight: '30px', fontWeight: 600},
  countBig: {fontSize: 26, lineHeight: '30px', fontWeight: 700, letterSpacing: '-0.02em'},
  dots: {display: 'grid', gridTemplateRows: {default: 'repeat(3, 18px)', [PHONE]: 'repeat(4, 16px)'}, gridAutoFlow: 'column', gridAutoColumns: {default: 18, [PHONE]: 16}, gap: 4},
  dot: {
    padding: 0,
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    borderWidth: 2,
    borderStyle: 'solid',
    borderRadius: '50%',
    cursor: 'pointer',
    transform: {default: 'none', ':hover': 'scale(1.18)'},
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '160ms', [STILL]: '0ms'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  dotColor: (color: string) => ({borderColor: color, backgroundColor: color}),
  dotCopy: {backgroundColor: 'transparent'},
  dotCopyOn: (color: string) => ({backgroundColor: color}),
  dotSpare: {opacity: 0.18},
  dotOn: {outline: '2px solid var(--color-text-primary)', outlineOffset: 1.5},
  once: {display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginBlockStart: 16, minHeight: 28},

  // ---- letters ----
  filter: {marginBlockStart: 26, marginBlockEnd: 6, maxWidth: 420},
  letters: {margin: 0, padding: 0, marginInline: -12, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 16,
    width: '100%',
    boxSizing: 'border-box',
    paddingInline: 12,
    paddingBlock: 13,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontVariantNumeric: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  rowSide: {fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap'},
  peek: {gridColumn: '1 / -1', marginBlockStart: 2, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'},
  marks: {gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 14, marginBlockStart: 5, fontSize: 13, lineHeight: '18px', fontWeight: 600},
  flagWord: {display: 'inline-flex', alignItems: 'center', gap: 5, paddingInline: 6, borderRadius: 4, backgroundColor: 'var(--flag)'},
  stack: {display: 'inline-flex', alignItems: 'center', gap: 6},

  // ---- one letter ----
  reader: {display: 'flex', flexDirection: 'column', minHeight: '100%', boxSizing: 'border-box'},
  readerBody: {flexGrow: 1, width: '100%', maxWidth: 640, boxSizing: 'border-box', marginInline: 'auto', paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 22},
  back: {marginBlockStart: -10, marginBlockEnd: 8, marginInlineStart: -8},
  readerName: {fontSize: 20, lineHeight: '26px', letterSpacing: '-0.01em'},
  sidePick: {marginBlockStart: 16},
  text: {margin: 0, marginBlockStart: 20, fontSize: 17, lineHeight: '28px', whiteSpace: 'pre-line', textWrap: 'pretty'},
  detail: {
    display: 'inline',
    paddingInline: 3,
    paddingBlock: 1,
    marginInline: -1,
    borderWidth: 0,
    borderBottomWidth: 2,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--flag-line)',
    borderRadius: 3,
    backgroundColor: 'var(--flag)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: '22px',
    textAlign: 'start',
    cursor: {default: 'pointer', ':disabled': 'default'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  detailHidden: {borderBottomColor: 'var(--ink-edge)', backgroundColor: 'var(--ink)', color: 'transparent', userSelect: 'none', boxShadow: 'inset 0 0 0 1px var(--ink-edge)'},
  private: {marginBlockStart: 22},
  privateHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  h3: {fontSize: 16, lineHeight: '22px'},
  plainList: {margin: 0, marginBlockStart: 4, padding: 0, listStyle: 'none'},
  privateRow: {display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', columnGap: 12, minHeight: 44, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', fontSize: 14, lineHeight: '20px'},
  first: {borderTopWidth: 0},
  signers: {margin: 0, marginBlockStart: 6, fontSize: 14, lineHeight: '22px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  added: {marginBlockStart: 10, paddingInlineStart: 14, borderInlineStartWidth: 3, borderInlineStartStyle: 'solid', borderInlineStartColor: 'var(--color-border-emphasized)', fontSize: 15, lineHeight: '22px'},

  // ---- decision ----
  foot: {position: 'sticky', insetBlockEnd: 0, paddingInline: {default: 28, [PHONE]: 16}, paddingBlock: 16, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', backgroundColor: 'var(--color-background-body)'},
  footInner: {maxWidth: {default: 'none', [NO_END]: 584}, marginInline: 'auto'},
  decide: {display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 10},
  reasons: {display: 'grid', gap: 8},
  reasonsHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, lineHeight: '20px', fontWeight: 600},
  decided: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', fontWeight: 600},
});

// ============= PIECES =============

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 12.500h14l-2.200 4.500H9.200zM14 17v5M10.500 22h7M16.500 12.500V9.800a2.300 2.300 0 0 0-2.300-2.300h-.700" fill="none" stroke="var(--color-on-accent)" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12.200" cy="7.500" r="1.500" fill="var(--color-on-accent)" />
    </svg>
  );
}

const SIDES: {id: Side; word: string}[] = [
  {id: 'for', word: 'For'},
  {id: 'unsure', word: 'Undecided'},
  {id: 'against', word: 'Against'},
];

const wordOf = (side: Side) => SIDES.find(one => one.id === side)!.word;

function tallyOf(letters: Letter[], side: Side, isOnce: boolean): number {
  return letters.filter(letter => letter.side === side && letter.status !== 'held').reduce((sum, letter) => sum + (isOnce ? 1 : sizeOf(letter)), 0);
}

function StackGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinejoin="round">
      <rect x="1" y="5" width="9" height="9" rx="1.500" />
      <path d="M3.500 3h7a1.500 1.500 0 0 1 1.500 1.500v7M6 1h6.500A1.500 1.500 0 0 1 14 2.500V9" strokeLinecap="round" />
    </svg>
  );
}

interface DotsProps {
  letters: Letter[];
  isOnce: boolean;
  selectedId: string;
  onSelect: (id: string) => void;
}

/** One dot for each person who wrote; copies of a letter are rings. */
function Dots({letters, isOnce, selectedId, onSelect}: DotsProps) {
  return (
    <div {...stylex.props(s.tally)}>
      {SIDES.map(side => {
        const mine = letters.filter(letter => letter.side === side.id && letter.status !== 'held');
        return (
          <div key={side.id} role="group" aria-label={side.word}>
            <span {...stylex.props(s.count, s.sideColor(\`var(--\${side.id})\`))} aria-live="polite">
              <span {...stylex.props(s.countBig)}>{tallyOf(letters, side.id, isOnce)}</span>
              {side.word}
            </span>
            <div {...stylex.props(s.dots)}>
              {mine.flatMap(letter =>
                Array.from({length: sizeOf(letter)}, (_, i) => (
                  <button
                    key={\`\${letter.id}-\${i}\`}
                    type="button"
                    tabIndex={i === 0 ? 0 : -1}
                    aria-hidden={i > 0}
                    aria-label={letter.signers ? \`\${letter.from}, \${letter.signers.length} copies\` : letter.from}
                    onClick={() => onSelect(letter.id)}
                    {...stylex.props(s.dot, s.dotColor(\`var(--\${side.id})\`), letter.signers !== undefined && s.dotCopy, letter.signers !== undefined && letter.id === selectedId && s.dotCopyOn(\`color-mix(in srgb, var(--\${side.id}) 42%, transparent)\`), isOnce && i > 0 && s.dotSpare, letter.id === selectedId && !letter.signers && s.dotOn)}
                  />
                )),
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface ReaderProps {
  letter: Letter;
  hidden: Set<string>;
  onBack?: () => void;
  onHide: (keys: string[], isHidden: boolean) => void;
  onSide: (side: Side) => void;
  onDecide: (status: Status, reason?: string) => void;
}

function Reader({letter, hidden, onBack, onHide, onSide, onDecide}: ReaderProps) {
  const [isHolding, setIsHolding] = useState(false);
  const pieces = piecesOf(letter);
  const details = pieces.filter(piece => piece.detail !== null);
  const showing = details.filter(piece => !hidden.has(piece.key));
  const blocking = showing.filter(piece => MUST_HIDE.includes(piece.detail!));
  const isNew = letter.status === 'new';

  return (
    <article {...stylex.props(s.reader)}>
      <div {...stylex.props(s.readerBody)}>
        {onBack && (
          <div {...stylex.props(s.back)}>
            <Button label="Letters" variant="ghost" icon={<Icon icon={ArrowLeftIcon} size="sm" />} onClick={onBack} />
          </div>
        )}
        <Heading level={2} xstyle={s.readerName}>
          {letter.from}
        </Heading>
        <span {...stylex.props(s.note)}>{letter.signers ? \`\${letter.signers.length} people sent this letter\` : letter.where}</span>
        <div {...stylex.props(s.sidePick)}>
          <SegmentedControl label="Which side" value={letter.side} onChange={side => onSide(side as Side)} layout="fill" size="sm">
            {SIDES.map(side => (
              <SegmentedControlItem key={side.id} value={side.id} label={side.word} />
            ))}
          </SegmentedControl>
        </div>

        <p {...stylex.props(s.text)}>
          {pieces.map(piece => {
            if (!piece.detail) return piece.text;
            const isHidden = hidden.has(piece.key);
            return (
              <button key={piece.key} type="button" disabled={!isNew} aria-pressed={isHidden} aria-label={\`\${DETAIL_WORDS[piece.detail]}, \${isHidden ? 'hidden' : 'showing'}\`} onClick={() => onHide([piece.key], !isHidden)} {...stylex.props(s.detail, isHidden && s.detailHidden)}>
                {piece.text}
              </button>
            );
          })}
        </p>

        {letter.added?.map(line => (
          <div key={line.who} {...stylex.props(s.added)}>
            {line.text}
            <span {...stylex.props(s.note)}> {line.who}</span>
          </div>
        ))}

        {details.length > 0 && (
          <section {...stylex.props(s.private)}>
            <div {...stylex.props(s.privateHead)}>
              <Heading level={3} xstyle={s.h3}>
                Keep private
              </Heading>
              {isNew && details.length > 1 && showing.length > 0 && <Button label="Hide all" variant="ghost" size="sm" onClick={() => onHide(details.map(piece => piece.key), true)} />}
            </div>
            <ul {...stylex.props(s.plainList)}>
              {details.map((piece, i) => (
                <li key={piece.key} {...stylex.props(s.privateRow, i === 0 && s.first)}>
                  <span>
                    {DETAIL_WORDS[piece.detail!]}
                    {MUST_HIDE.includes(piece.detail!) && <span {...stylex.props(s.note)}>, required</span>}
                  </span>
                  <Switch label={\`Hide \${DETAIL_WORDS[piece.detail!].toLowerCase()}\`} isLabelHidden size="sm" value={hidden.has(piece.key)} isDisabled={!isNew} onChange={isHidden => onHide([piece.key], isHidden)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {letter.signers && (
          <section {...stylex.props(s.private)}>
            <Heading level={3} xstyle={s.h3}>
              Signed by
            </Heading>
            <p {...stylex.props(s.signers)}>{letter.signers.join(', ')}</p>
          </section>
        )}
      </div>

      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.footInner)}>
          {!isNew && (
            <div {...stylex.props(s.decided)}>
              {letter.status === 'public' ? 'Public now' : \`Held: \${letter.reason?.toLowerCase()}\`}
              <Button label={letter.status === 'public' ? 'Take down' : 'Review again'} variant="secondary" onClick={() => onDecide('new')} />
            </div>
          )}
          {isNew && isHolding && (
            <div {...stylex.props(s.reasons)}>
              <span {...stylex.props(s.reasonsHead)}>
                Why hold it?
                <Button label="Never mind" variant="ghost" size="sm" onClick={() => setIsHolding(false)} />
              </span>
              {REASONS.map(reason => (
                <Button key={reason} label={reason} variant="secondary" width="100%" onClick={() => onDecide('held', reason)} />
              ))}
            </div>
          )}
          {isNew && !isHolding && (
            <div {...stylex.props(s.decide)}>
              <Button label="Hold" variant="secondary" size="lg" onClick={() => setIsHolding(true)} />
              {blocking.length > 0 ? (
                <Button label={\`Hide \${DETAIL_WORDS[blocking[0].detail!].toLowerCase()} and publish\`} variant="primary" size="lg" width="100%" icon={<Icon icon={EyeOffIcon} size="sm" />} onClick={() => {
                  onHide(blocking.map(piece => piece.key), true);
                  onDecide('public');
                }} />
              ) : (
                <Button label={letter.signers ? \`Publish with \${letter.signers.length} names\` : 'Publish'} variant="primary" size="lg" width="100%" onClick={() => onDecide('public')} />
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

// ============= PAGE =============

const EMPTY: Record<Status, string> = {new: 'Every letter has been read', public: 'Nothing is public yet', held: 'Nothing is on hold'};

export default function PublicCommentModeration() {
  const hasEnd = !useMediaQuery(NO_END.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [letters, setLetters] = useState(LETTERS);
  const [itemId, setItemId] = useState('larch');
  const [selectedId, setSelectedId] = useState('pruitt');
  const [show, setShow] = useState<Status>('new');
  const [isOnce, setIsOnce] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(['vogel-1', 'crypto-1']));

  const item = DOCKET.find(one => one.id === itemId)!;
  const mine = letters.filter(letter => letter.item === itemId);
  const shown = mine.filter(letter => letter.status === show);
  const letter = letters.find(one => one.id === selectedId)!;
  const left = letters.filter(one => one.status === 'new').length;
  const hasCopies = mine.some(one => one.signers && one.status !== 'held');
  const countOf = (status: Status) => mine.filter(one => one.status === status).length;

  const pickItem = (id: string) => {
    setItemId(id);
    setShow('new');
    const first = letters.find(one => one.item === id && one.status === 'new') ?? letters.find(one => one.item === id)!;
    setSelectedId(first.id);
  };
  const open = (id: string) => {
    setSelectedId(id);
    setShow(letters.find(one => one.id === id)!.status);
    setIsOpen(true);
  };
  const decide = (status: Status, reason?: string) => {
    setLetters(list => list.map(one => (one.id === selectedId ? {...one, status, reason} : one)));
    if (status === 'new') {
      setShow('new');
      return;
    }
    // Move on to the next unread letter for this item.
    const waiting = mine.filter(one => one.status === 'new');
    const at = waiting.findIndex(one => one.id === selectedId);
    const next = waiting[at + 1] ?? waiting.find(one => one.id !== selectedId);
    if (next) setSelectedId(next.id);
    if (!next || !hasEnd) setIsOpen(false);
  };
  const hide = (keys: string[], isHidden: boolean) => {
    setHidden(all => {
      const next = new Set(all);
      for (const key of keys) {
        if (isHidden) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const reader = (
    <Reader
      key={selectedId}
      letter={letter}
      hidden={hidden}
      onBack={hasEnd ? undefined : () => setIsOpen(false)}
      onHide={hide}
      onSide={side => setLetters(list => list.map(one => (one.id === selectedId ? {...one, side} : one)))}
      onDecide={decide}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Logo />
              <div {...stylex.props(s.headerWords)}>
                <Heading level={1} xstyle={s.title}>
                  Tuesday’s hearing
                </Heading>
                <span {...stylex.props(s.note)} aria-live="polite">
                  {left === 0 ? 'Every letter is read' : \`\${left} letters to read\`}
                </span>
              </div>
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={300} padding={0} label="Docket">
              <Heading level={2} xstyle={s.docketTitle}>
                On the docket
              </Heading>
              <ul {...stylex.props(s.docket)}>
                {DOCKET.map(one => {
                  const all = letters.filter(two => two.item === one.id);
                  const waiting = all.filter(two => two.status === 'new').length;
                  return (
                    <li key={one.id}>
                      <button type="button" aria-current={one.id === itemId} onClick={() => pickItem(one.id)} {...stylex.props(s.docketRow, one.id === itemId && s.docketOn)}>
                        <span {...stylex.props(s.docketNumber)}>{one.number}</span>
                        <span>
                          <span {...stylex.props(s.strong)}>{one.name}</span>
                          <span {...stylex.props(s.lean)} aria-hidden="true">
                            {SIDES.map(side => (
                              <span key={side.id} {...stylex.props(s.leanPart, s.leanGrow(tallyOf(all, side.id, isOnce)), s.fill(\`var(--\${side.id})\`))} />
                            ))}
                          </span>
                          <span {...stylex.props(s.note)}>{waiting === 0 ? 'All read' : \`\${waiting} to read\`}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label="Letters">
            {!hasEnd && isOpen ? (
              reader
            ) : (
              <div {...stylex.props(s.item)}>
                {isPhone && (
                  <div {...stylex.props(s.pick)}>
                    <Selector label="Docket item" isLabelHidden value={itemId} onChange={pickItem} options={DOCKET.map(one => ({value: one.id, label: \`\${one.number}. \${one.name}\`}))} />
                  </div>
                )}
                <Heading level={2} xstyle={s.itemTitle}>
                  {item.name}
                </Heading>
                <p {...stylex.props(s.about)}>{item.about}</p>
                <Dots letters={mine} isOnce={isOnce} selectedId={hasEnd ? selectedId : ''} onSelect={open} />
                {hasCopies && (
                  <div {...stylex.props(s.once)}>
                    <Switch label="Count form letters once" value={isOnce} onChange={setIsOnce} />
                  </div>
                )}
                <div {...stylex.props(s.filter)}>
                  <SegmentedControl label="Show letters" value={show} onChange={next => setShow(next as Status)} layout="fill">
                    <SegmentedControlItem value="new" label={\`To read \${countOf('new')}\`} />
                    <SegmentedControlItem value="public" label={\`Public \${countOf('public')}\`} />
                    <SegmentedControlItem value="held" label={\`Held \${countOf('held')}\`} />
                  </SegmentedControl>
                </div>
                {shown.length === 0 && <EmptyState title={EMPTY[show]} />}
                <ul {...stylex.props(s.letters)}>
                  {shown.map(one => {
                    const open = piecesOf(one).filter(piece => piece.detail && !hidden.has(piece.key));
                    const isOn = hasEnd && one.id === selectedId;
                    return (
                      <li key={one.id}>
                        <button type="button" aria-current={isOn} onClick={() => {
                          setSelectedId(one.id);
                          setIsOpen(true);
                        }} {...stylex.props(s.row, isOn && s.docketOn)}>
                          <span {...stylex.props(s.strong)}>{one.from}</span>
                          <span {...stylex.props(s.rowSide, s.sideColor(\`var(--\${one.side})\`))}>{wordOf(one.side)}</span>
                          <span {...stylex.props(s.peek)}>{plain(one)}</span>
                          {(one.signers || (open.length > 0 && one.status === 'new')) && (
                            <span {...stylex.props(s.marks)}>
                              {one.signers && (
                                <span {...stylex.props(s.stack)}>
                                  <StackGlyph />
                                  {one.signers.length} copies
                                </span>
                              )}
                              {open.length > 0 && one.status === 'new' && <span {...stylex.props(s.flagWord)}>{open.length === 1 ? DETAIL_WORDS[open[0].detail!] : \`\${open.length} private details\`}</span>}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </LayoutContent>
        }
        end={
          hasEnd ? (
            <LayoutPanel hasDivider width={460} padding={0} label="Letter">
              {reader}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};