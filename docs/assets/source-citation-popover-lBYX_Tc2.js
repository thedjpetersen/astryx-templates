var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Source Citation Popover — every sentence in an AI summary opens the exact
 * paragraph it came from, says whether the two agree, and lets the reader
 * settle it without leaving the line.
 *
 * Frame: LayoutHeader (mark, title, settled count, copy) | one page of prose in
 * a 660px measure | a popover on the open claim | a drawer 560 wide with the
 * whole source page.
 *
 * Three outcomes, three marks: words that agree get a quiet underline, words
 * that differ get an amber wash, and a claim with no source gets a red dashed
 * line. Correcting a claim rewrites the sentence. Removing one strikes it. The
 * summary can be copied once every claim is settled.
 *
 * Responsive contract:
 * - >=641px: popover beside the claim, drawer from the end edge.
 * - <=640px: the popover spans the screen, or becomes a bottom sheet on touch,
 *   and the drawer takes the full width.
 *
 * Container policy: prose on the page. The popover and the source page are the
 * only raised objects.
 *
 * Fixture policy: six claims about one fictional agreement. No clocks or
 * randomness.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  SearchXIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Match = 'agrees' | 'differs' | 'missing';
type Outcome = 'confirmed' | 'corrected' | 'removed';

interface Claim {
  id: string;
  text: string;
  match: Match;
  /** What the check found, in one line. */
  finding: string;
  doc: string;
  section: string;
  heading: string;
  page: number;
  pages: number;
  /** Paragraphs on the page. The cited one is at \`at\`; {braces} mark the words that matter. */
  lines: string[];
  at: number;
  /** The disagreement, side by side. */
  summarySays?: string;
  pageSays?: string;
  /** The sentence that would be true. */
  fix?: string;
}

const MSA = 'Skylark MSA, version 4';

const CLAIMS: Claim[] = [
  {
    id: 'price',
    text: 'Skylark can raise its price once a year, by no more than 7%.',
    match: 'agrees',
    finding: 'The page says the same thing.',
    doc: MSA,
    section: '§ 4.3',
    heading: '4 Fees',
    page: 8,
    pages: 31,
    lines: [
      '4.2 Customer will pay each undisputed invoice within forty-five days after the invoice date.',
      '4.3 Vendor may increase the fees {once in any twelve-month period} by {no more than seven percent}, on ninety days’ notice.',
      '4.4 Fees do not include taxes. Customer will pay any sales or use tax that applies to the Services.',
      '4.5 If Customer disputes part of an invoice in good faith, it may withhold that part until the dispute is resolved.',
    ],
    at: 1,
  },
  {
    id: 'delete',
    text: 'Skylark must delete Kestrel’s data within 30 days after the contract ends.',
    match: 'differs',
    finding: 'The number is different.',
    doc: MSA,
    section: '§ 13.5',
    heading: '13 End of the agreement',
    page: 25,
    pages: 31,
    lines: [
      '13.4 On request, Vendor will make Customer Data available for export for thirty days after this Agreement ends.',
      '13.5 Vendor will delete all Customer Data {within sixty days} after this Agreement ends, and will confirm the deletion in writing.',
      '13.6 Vendor may keep copies in routine backups until they expire, and Section 8 continues to apply to them.',
      '13.7 Sections 8, 9, 11, and 16 survive the end of this Agreement.',
    ],
    at: 1,
    summarySays: '30 days',
    pageSays: '60 days',
    fix: 'Skylark must delete Kestrel’s data within 60 days after the contract ends.',
  },
  {
    id: 'leave',
    text: 'Kestrel can leave without a fee if uptime drops below 99.5% two months in a row.',
    match: 'agrees',
    finding: 'The page says the same thing.',
    doc: 'Skylark order form',
    section: '§ 5.4',
    heading: '5 Availability',
    page: 4,
    pages: 6,
    lines: [
      '5.3 Service credits are applied to the next invoice and are not paid in cash.',
      '5.4 If monthly uptime is {below 99.5% in two consecutive months}, Customer may end this Order Form {without penalty} on ten days’ notice.',
      '5.5 Scheduled maintenance does not count toward uptime if Vendor gives five days’ notice.',
    ],
    at: 1,
  },
  {
    id: 'region',
    text: 'Customer data stays in the United States and the European Union.',
    match: 'agrees',
    finding: 'The page says the same thing.',
    doc: 'Skylark data addendum',
    section: '§ 3.1',
    heading: '3 Location of data',
    page: 3,
    pages: 11,
    lines: [
      '3.1 Vendor will store and process Customer Data {only in the United States and the European Union}.',
      '3.2 Vendor will give Customer thirty days’ notice before it adds a region, and Customer may object.',
      '3.3 Support staff outside these regions may view Customer Data only with Customer’s approval.',
    ],
    at: 0,
  },
  {
    id: 'notice',
    text: 'Skylark will tell Kestrel about any security incident within 48 hours.',
    match: 'differs',
    finding: 'The page is narrower. It covers confirmed incidents only.',
    doc: MSA,
    section: '§ 10.4',
    heading: '10 Security',
    page: 20,
    pages: 31,
    lines: [
      '10.3 Vendor will have an independent firm test the Services every year and will share a summary.',
      '10.4 Vendor will notify Customer of a {confirmed security incident} affecting Customer Data within forty-eight hours after it is confirmed.',
      '10.5 Vendor will cooperate with Customer’s investigation and will bear its own costs of doing so.',
    ],
    at: 1,
    summarySays: 'any incident',
    pageSays: 'confirmed incidents',
    fix: 'Skylark will tell Kestrel about a confirmed security incident within 48 hours.',
  },
  {
    id: 'insurance',
    text: 'Skylark carries $10 million of cyber insurance.',
    match: 'missing',
    finding: 'No amount appears in any of the 42 documents.',
    doc: MSA,
    section: '§ 15.2',
    heading: '15 Insurance',
    page: 28,
    pages: 31,
    lines: [
      '15.1 Each party will comply with the workers’ compensation laws that apply to it.',
      '15.2 Vendor will maintain insurance of the kinds and in the amounts that are {customary in its industry}.',
      '15.3 On request, Vendor will provide a certificate of insurance once a year.',
    ],
    at: 1,
    fix: 'Skylark promises only the insurance that is customary in its industry.',
  },
];

const PARAGRAPHS: Array<{heading: string; before: string; claims: string[]; after: string}> = [
  {
    heading: 'Cost',
    before: 'The first year costs $412,000 and the term is three years.',
    claims: ['price'],
    after: 'There is no discount for paying early.',
  },
  {
    heading: 'Leaving',
    before: 'Kestrel cannot end the contract early just because it wants to.',
    claims: ['leave', 'delete'],
    after: '',
  },
  {
    heading: 'Data and security',
    before: '',
    claims: ['region', 'notice', 'insurance'],
    after: 'We recommend asking for a named amount before signing.',
  },
];
/** Claims in reading order, which is also their number on the page. */
const ORDER = PARAGRAPHS.flatMap(paragraph => paragraph.claims);
const claimOf = (id: string) => CLAIMS.find(claim => claim.id === id) as Claim;

const stripBraces = (text: string) => text.replace(/[{}]/g, '');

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
  '--color-background-popover': 'light-dark(#FFFFFF, #28252B)',
  '--color-text-secondary': 'light-dark(#625C61, #ADA7AE)',
  '--color-border': 'light-dark(#E5E1DC, #343138)',
  '--color-border-emphasized': 'light-dark(#CFC9C2, #4C4851)',
  '--color-neutral': 'light-dark(rgba(66, 48, 34, 0.085), rgba(238, 228, 238, 0.13))',
  '--color-overlay-hover': 'light-dark(rgba(66, 48, 34, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-overlay-pressed': 'light-dark(rgba(66, 48, 34, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-track': 'light-dark(#DBD5CE, #48444D)',
  '--sc-stage': 'light-dark(#EEEBE6, #131214)',
  '--sc-paper': 'light-dark(#FFFFFF, #232126)',
  '--sc-mark': 'light-dark(#FBE7A1, #66531A)',
  '--sc-ok': 'light-dark(#22683F, #88D5A5)',
  '--sc-ok-wash': 'light-dark(#DDF0E4, #1D3827)',
  '--sc-ok-line': 'light-dark(#8FC3A5, #3F7A57)',
  '--sc-warn': 'light-dark(#7E4B00, #F2C27A)',
  '--sc-warn-wash': 'light-dark(#FDEBC9, #46330F)',
  '--sc-warn-line': 'light-dark(#D4861A, #E3A94A)',
  '--sc-bad': 'light-dark(#A32219, #FFA79D)',
  '--sc-bad-wash': 'light-dark(#FBE3DF, #4C2220)',
  '--sc-bad-line': 'light-dark(#C2352B, #FF8F84)',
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

  // ---- summary ----
  sheet: {
    minHeight: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--color-background-surface)',
    paddingBlock: {default: 56, [PHONE]: 28},
    paddingInline: {default: 32, [PHONE]: 20},
  },
  column: {maxWidth: 660, marginInline: 'auto'},
  title: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: {default: 36, [PHONE]: 28},
    lineHeight: {default: '44px', [PHONE]: '36px'},
    fontWeight: 700,
    letterSpacing: '-0.016em',
    textWrap: 'balance',
  },
  by: {
    margin: 0,
    marginBlockStart: 10,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  h2: {
    margin: 0,
    marginBlockStart: 34,
    marginBlockEnd: 6,
    fontFamily: SERIF,
    fontSize: 22,
    lineHeight: '30px',
    fontWeight: 700,
    letterSpacing: '-0.006em',
  },
  p: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: {default: 19, [PHONE]: 17.5},
    lineHeight: {default: '33px', [PHONE]: '31px'},
    textWrap: 'pretty',
  },
  claim: {
    paddingBlock: 2,
    cursor: 'pointer',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
  },
  agrees: {boxShadow: '0 1.5px 0 var(--sc-ok-line)'},
  differs: {backgroundColor: 'var(--sc-warn-wash)', boxShadow: '0 2px 0 var(--sc-warn-line)'},
  missing: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dashed',
    textDecorationColor: 'var(--sc-bad-line)',
    textDecorationThickness: 2,
    textUnderlineOffset: 6,
  },
  open: {backgroundColor: 'var(--color-accent-muted)'},
  openWarn: {backgroundColor: 'var(--sc-warn-wash)'},
  struck: {
    textDecoration: 'line-through',
    textDecorationThickness: 1.5,
    color: 'var(--color-text-secondary)',
  },
  glue: {whiteSpace: 'nowrap'},
  chip: {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 22,
    height: 21,
    marginInlineStart: 6,
    paddingInline: 6,
    borderWidth: 0,
    borderRadius: 7,
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 13,
    lineHeight: '21px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    verticalAlign: '1.5px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    '::after': {content: '""', position: 'absolute', inset: -6},
  },
  chipOk: {backgroundColor: 'var(--sc-ok-wash)', color: 'var(--sc-ok)'},
  chipOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  // ---- popover ----
  pop: {
    display: 'flex',
    flexDirection: 'column',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    textAlign: 'start',
    whiteSpace: 'normal',
  },
  popTop: {
    display: 'grid',
    gridTemplateColumns: '58px minmax(0, 1fr) auto',
    columnGap: 14,
    alignItems: 'center',
    paddingBlock: 14,
    paddingInline: 16,
  },
  thumbButton: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  thumb: {
    display: 'block',
    width: 58,
    height: 74,
    borderRadius: 3,
    boxShadow: '0 0 0 1px var(--color-border-emphasized)',
  },
  popDoc: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 650},
  popWhere: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  quote: {
    margin: 0,
    paddingInline: 16,
    fontFamily: SERIF,
    fontSize: 16.5,
    lineHeight: '26px',
    textWrap: 'pretty',
  },
  words: {
    backgroundColor: 'var(--sc-mark)',
    color: 'inherit',
    paddingBlock: 2,
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  },
  finding: {
    display: 'grid',
    gridTemplateColumns: '16px minmax(0, 1fr)',
    columnGap: 8,
    marginBlockStart: 14,
    marginInline: 16,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },
  findingIcon: {display: 'inline-flex', height: 20, alignItems: 'center'},
  ok: {color: 'var(--sc-ok)'},
  warn: {color: 'var(--sc-warn)'},
  bad: {color: 'var(--sc-bad)'},
  compare: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    gap: 2,
    marginBlockStart: 10,
    marginInline: 16,
  },
  compareSide: {
    paddingBlock: 9,
    paddingInline: 12,
    backgroundColor: 'var(--sc-bad-wash)',
    borderStartStartRadius: 10,
    borderEndStartRadius: 10,
  },
  compareEnd: {
    backgroundColor: 'var(--sc-ok-wash)',
    borderRadius: 0,
    borderStartEndRadius: 10,
    borderEndEndRadius: 10,
  },
  compareLabel: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  compareValue: {display: 'block', fontSize: 15, lineHeight: '21px', fontWeight: 650},
  foot: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingBlock: 14,
    paddingInline: 16,
  },
  footEnd: {marginInlineStart: 'auto', marginInlineEnd: -10},
  settled: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },

  // ---- drawer ----
  drawer: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--sc-stage)',
  },
  drawerHead: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    paddingBlock: 14,
    paddingInlineStart: 24,
    paddingInlineEnd: 14,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  drawerBody: {flexGrow: 1, padding: {default: 24, [PHONE]: 16}},
  claimBox: {margin: 0, marginBlockEnd: 20, fontSize: 15, lineHeight: '23px'},
  claimLabel: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  paper: {
    boxSizing: 'border-box',
    minHeight: 520,
    paddingBlock: 36,
    paddingInlineStart: {default: 28, [PHONE]: 14},
    paddingInlineEnd: {default: 44, [PHONE]: 22},
    backgroundColor: 'var(--sc-paper)',
    borderRadius: 3,
    boxShadow: 'var(--shadow-med)',
  },
  paperRun: {
    display: 'flex',
    justifyContent: 'space-between',
    paddingInlineStart: 24,
    marginBlockEnd: 22,
    fontFamily: SERIF,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  paperHead: {
    margin: 0,
    marginBlockEnd: 12,
    paddingInlineStart: 24,
    fontFamily: SERIF,
    fontSize: 18,
    lineHeight: '26px',
    fontWeight: 700,
  },
  para: {
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr)',
    columnGap: 10,
    marginBlockEnd: 14,
  },
  paraNumber: {
    fontSize: 12,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
  },
  paraText: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: 16,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  paraOn: {color: 'var(--color-text-primary)'},
  paraNumberOn: {color: 'var(--color-text-accent)', fontWeight: 700},
  drawerFoot: {
    position: 'sticky',
    insetBlockEnd: 0,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingInline: 8,
  },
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

/** The source page in miniature. Line lengths follow the real paragraphs. */
function PageThumb({claim}: {claim: Claim}) {
  const lines: Array<{width: number; isCited: boolean; isFirst: boolean}> = [];
  claim.lines.forEach((text, index) => {
    const count = Math.max(2, Math.round(text.length / 42));
    for (let i = 0; i < count; i++)
      lines.push({width: i === count - 1 ? 26 : 42, isCited: index === claim.at, isFirst: i === 0});
  });
  let y = 14;
  return (
    <svg viewBox="0 0 58 74" aria-hidden="true" {...stylex.props(s.thumb)}>
      <rect width="58" height="74" rx="3" fill="var(--sc-paper)" />
      <rect x="8" y="7" width="22" height="2.5" rx="1.25" fill="var(--color-text-secondary)" />
      {lines.map((line, index) => {
        if (index > 0) y += line.isFirst ? 6.4 : 4.2;
        return (
          <g key={index}>
            {line.isCited && (
              <rect
                x="5.5"
                y={y - 1.4}
                width={line.width + 5}
                height="4.6"
                rx="1"
                fill="var(--sc-mark)"
              />
            )}
            <rect
              x="8"
              y={y}
              width={line.width}
              height="1.8"
              rx="0.9"
              fill={line.isCited ? 'var(--color-text-primary)' : 'var(--color-border-emphasized)'}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Source text with the words that decide the claim highlighted. */
function Quoted({text}: {text: string}) {
  const parts = text.split(/[{}]/);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} {...stylex.props(s.words)}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

function Finding({claim}: {claim: Claim}) {
  const icon = {agrees: CheckIcon, differs: TriangleAlertIcon, missing: SearchXIcon}[claim.match];
  return (
    <div
      {...stylex.props(
        s.finding,
        claim.match === 'agrees' && s.ok,
        claim.match === 'differs' && s.warn,
        claim.match === 'missing' && s.bad,
      )}>
      <span {...stylex.props(s.findingIcon)}>
        <Icon icon={icon} size="sm" />
      </span>
      {claim.finding}
    </div>
  );
}

function Compare({claim}: {claim: Claim}) {
  if (!claim.summarySays) return null;
  return (
    <div {...stylex.props(s.compare)}>
      <span {...stylex.props(s.compareSide)}>
        <span {...stylex.props(s.compareLabel)}>Summary</span>
        <span {...stylex.props(s.compareValue)}>{claim.summarySays}</span>
      </span>
      <span {...stylex.props(s.compareSide, s.compareEnd)}>
        <span {...stylex.props(s.compareLabel)}>Page {claim.page}</span>
        <span {...stylex.props(s.compareValue)}>{claim.pageSays}</span>
      </span>
    </div>
  );
}

const OUTCOME_WORD: Record<Outcome, string> = {
  confirmed: 'Confirmed',
  corrected: 'Corrected',
  removed: 'Removed',
};

interface ActionsProps {
  claim: Claim;
  outcome: Outcome | undefined;
  onSettle: (outcome: Outcome | undefined) => void;
  end?: ReactNode;
}

function Actions({claim, outcome, onSettle, end}: ActionsProps) {
  return (
    <div {...stylex.props(s.foot)}>
      {outcome !== undefined && (
        <>
          <span role="status" {...stylex.props(s.settled, s.ok)}>
            <Icon icon={CheckIcon} size="sm" />
            {OUTCOME_WORD[outcome]}
          </span>
          <Button label="Undo" size="sm" variant="ghost" onClick={() => onSettle(undefined)} />
        </>
      )}
      {outcome === undefined && claim.match === 'agrees' && (
        <>
          <Button label="Confirm" variant="primary" onClick={() => onSettle('confirmed')} />
          <Button label="Remove" onClick={() => onSettle('removed')} />
        </>
      )}
      {outcome === undefined && claim.match === 'differs' && (
        <>
          <Button label="Correct it" variant="primary" onClick={() => onSettle('corrected')} />
          <Button label="Keep as is" onClick={() => onSettle('confirmed')} />
        </>
      )}
      {outcome === undefined && claim.match === 'missing' && (
        <>
          <Button label="Remove" variant="primary" onClick={() => onSettle('removed')} />
          <Button label="Use this wording" onClick={() => onSettle('corrected')} />
        </>
      )}
      {end && <span {...stylex.props(s.footEnd)}>{end}</span>}
    </div>
  );
}

interface CitationProps {
  claim: Claim;
  number: number;
  outcome: Outcome | undefined;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSettle: (outcome: Outcome | undefined) => void;
  onOpenPage: () => void;
}

/** One claim, its number, and the popover that hangs from it. */
function Citation({
  claim,
  number,
  outcome,
  isOpen,
  onOpenChange,
  onSettle,
  onOpenPage,
}: CitationProps) {
  const text = outcome === 'corrected' && claim.fix ? claim.fix : claim.text;
  const cut = text.lastIndexOf(' ') + 1;
  const isLive = outcome === undefined;
  const look = stylex.props(
    s.claim,
    isLive && claim.match === 'agrees' && s.agrees,
    isLive && claim.match === 'differs' && s.differs,
    isLive && claim.match === 'missing' && s.missing,
    outcome === 'removed' && s.struck,
    isOpen && s.open,
    isOpen && isLive && claim.match === 'differs' && s.openWarn,
  );
  const content = (
    <div {...stylex.props(s.pop)}>
      <div {...stylex.props(s.popTop)}>
        <button
          type="button"
          aria-label={\`Open page \${claim.page}\`}
          onClick={onOpenPage}
          {...stylex.props(s.thumbButton)}>
          <PageThumb claim={claim} />
        </button>
        <div>
          <span {...stylex.props(s.popDoc)}>
            {claim.match === 'missing' ? 'Closest passage' : claim.doc}
          </span>
          {claim.match === 'missing' && <span {...stylex.props(s.popWhere)}>{claim.doc}</span>}
          <span {...stylex.props(s.popWhere)}>
            {claim.section}, page {claim.page}, paragraph {claim.at + 1}
          </span>
        </div>
      </div>
      <blockquote {...stylex.props(s.quote)}>
        <Quoted text={claim.lines[claim.at].replace(/^[\\d.]+ /, '')} />
      </blockquote>
      <Finding claim={claim} />
      <Compare claim={claim} />
      <Actions
        claim={claim}
        outcome={outcome}
        onSettle={onSettle}
        end={<Button label="Open page" variant="ghost" onClick={onOpenPage} />}
      />
    </div>
  );
  return (
    <>
      <span {...look} onClick={() => onOpenChange(true)}>
        {text.slice(0, cut)}
      </span>
      <span {...stylex.props(s.glue)}>
        <span {...look} onClick={() => onOpenChange(true)}>
          {text.slice(cut)}
        </span>
        <Popover
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          placement="below"
          alignment="center"
          width={404}
          padding={0}
          hasAutoFocus={false}
          presentation="adaptive"
          label={\`Source \${number}\`}
          content={content}>
          <button
            type="button"
            id={\`claim-\${claim.id}\`}
            aria-label={\`Source \${number}: \${claim.finding}\${outcome ? \` \${OUTCOME_WORD[outcome]}.\` : ''}\`}
            {...stylex.props(s.chip, !isLive && s.chipOk, isOpen && s.chipOn)}>
            {outcome === 'removed' ? (
              <Icon icon={XIcon} size="xsm" />
            ) : outcome !== undefined ? (
              <Icon icon={CheckIcon} size="xsm" />
            ) : (
              number
            )}
          </button>
        </Popover>
      </span>{' '}
    </>
  );
}

// ============= PAGE =============

export default function SourceCitationPopover() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [outcomes, setOutcomes] = useState<Record<string, Outcome | undefined>>({
    price: 'confirmed',
  });
  const [openId, setOpenId] = useState<string | null>(isPhone ? null : 'delete');
  const [pageId, setPageId] = useState<string>('delete');
  const [isPageOpen, setIsPageOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const left = ORDER.filter(id => outcomes[id] === undefined);
  const claim = claimOf(pageId);
  const pageIndex = ORDER.indexOf(pageId);

  const settle = (id: string, outcome: Outcome | undefined) => {
    setOutcomes(map => ({...map, [id]: outcome}));
    setIsCopied(false);
  };
  const next = () => {
    const id = left.find(item => item !== openId) ?? left[0];
    if (!id) return;
    document.getElementById(\`claim-\${id}\`)?.scrollIntoView({block: 'center'});
    setOpenId(id);
  };

  const copy = () => {
    const text = PARAGRAPHS.map(paragraph => {
      const kept = paragraph.claims
        .filter(id => outcomes[id] !== 'removed')
        .map(id => {
          const item = claimOf(id);
          return \`\${outcomes[id] === 'corrected' && item.fix ? item.fix : item.text} (\${item.doc}, \${item.section})\`;
        });
      return \`\${paragraph.heading}\\n\${[paragraph.before, ...kept, paragraph.after].filter(Boolean).join(' ')}\`;
    }).join('\\n\\n');
    void navigator.clipboard?.writeText(text);
    setIsCopied(true);
  };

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
                  Skylark summary
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {left.length === 0
                    ? 'Every claim is settled'
                    : left.length === 1
                      ? '1 claim to check'
                      : \`\${left.length} claims to check\`}
                </span>
              </div>
              {left.length > 0 ? (
                <Button label="Check next" variant="primary" onClick={next} />
              ) : (
                <Button
                  label={isCopied ? 'Copied' : 'Copy summary'}
                  variant="primary"
                  icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
                  onClick={copy}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Summary">
            <div {...stylex.props(s.sheet)}>
              <article {...stylex.props(s.column)}>
                <h2 {...stylex.props(s.title)}>What Kestrel is agreeing to with Skylark</h2>
                <p {...stylex.props(s.by)}>
                  For the Kestrel board, July 15. Written by Casewright from 42 documents.
                </p>
                {PARAGRAPHS.map(paragraph => (
                  <section key={paragraph.heading} aria-label={paragraph.heading}>
                    <h3 {...stylex.props(s.h2)}>{paragraph.heading}</h3>
                    <div {...stylex.props(s.p)}>
                      {paragraph.before && \`\${paragraph.before} \`}
                      {paragraph.claims.map(id => (
                        <Citation
                          key={id}
                          claim={claimOf(id)}
                          number={ORDER.indexOf(id) + 1}
                          outcome={outcomes[id]}
                          isOpen={openId === id}
                          onOpenChange={isOpen =>
                            setOpenId(current => (isOpen ? id : current === id ? null : current))
                          }
                          onSettle={outcome => settle(id, outcome)}
                          onOpenPage={() => {
                            setOpenId(null);
                            setPageId(id);
                            setIsPageOpen(true);
                          }}
                        />
                      ))}
                      {paragraph.after}
                    </div>
                  </section>
                ))}
              </article>
            </div>
          </LayoutContent>
        }
      />
      <Drawer
        isOpen={isPageOpen}
        onOpenChange={setIsPageOpen}
        side="end"
        width={560}
        experimental={{isFullWidthOnMobile: true}}
        label={\`\${claim.doc}, page \${claim.page}\`}
        padding={0}>
        <div {...stylex.props(s.drawer)}>
          <div {...stylex.props(s.drawerHead)}>
            <div {...stylex.props(s.grow)}>
              <span {...stylex.props(s.popDoc)}>{claim.doc}</span>
              <span {...stylex.props(s.popWhere)}>
                Page {claim.page} of {claim.pages}
              </span>
            </div>
            <IconButton
              label="Previous claim"
              variant="ghost"
              icon={<Icon icon={ChevronLeftIcon} size="sm" />}
              isDisabled={pageIndex <= 0}
              onClick={() => setPageId(ORDER[pageIndex - 1])}
            />
            <IconButton
              label="Next claim"
              variant="ghost"
              icon={<Icon icon={ChevronRightIcon} size="sm" />}
              isDisabled={pageIndex >= ORDER.length - 1}
              onClick={() => setPageId(ORDER[pageIndex + 1])}
            />
            <IconButton
              label="Close"
              variant="ghost"
              icon={<Icon icon={XIcon} size="sm" />}
              onClick={() => setIsPageOpen(false)}
            />
          </div>
          <div {...stylex.props(s.drawerBody)}>
            <p {...stylex.props(s.claimBox)}>
              <span {...stylex.props(s.claimLabel)}>The summary says</span>
              {outcomes[pageId] === 'corrected' && claim.fix ? claim.fix : claim.text}
            </p>
            <article aria-label={\`Page \${claim.page}\`} {...stylex.props(s.paper)}>
              <div {...stylex.props(s.paperRun)}>
                <span>{claim.doc}</span>
                <span>{claim.page}</span>
              </div>
              <h3 {...stylex.props(s.paperHead)}>{claim.heading}</h3>
              {claim.lines.map((text, index) => (
                <div key={text} {...stylex.props(s.para)}>
                  <span
                    aria-hidden="true"
                    {...stylex.props(s.paraNumber, index === claim.at && s.paraNumberOn)}>
                    {index + 1}
                  </span>
                  <p {...stylex.props(s.paraText, index === claim.at && s.paraOn)}>
                    {index === claim.at ? <Quoted text={text} /> : stripBraces(text)}
                  </p>
                </div>
              ))}
            </article>
          </div>
          <div {...stylex.props(s.drawerFoot)}>
            <Finding claim={claim} />
            <Actions
              claim={claim}
              outcome={outcomes[pageId]}
              onSettle={outcome => settle(pageId, outcome)}
            />
          </div>
        </div>
      </Drawer>
    </div>
  );
}
`;export{e as default};