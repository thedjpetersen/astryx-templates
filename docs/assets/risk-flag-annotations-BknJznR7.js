var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Inline Risk Flag Annotations — risky wording marked where it sits in a
 * contract, with the firm’s playbook ready to replace it.
 *
 * Frame: LayoutHeader (mark, document, risk left, copy redlines) | page strip
 * 64 with a tick per flag | the contract page in a 640px measure | a margin of
 * flags 384 wide. The open flag lines up with its words and the others make
 * room for it.
 *
 * Each flag shows a ladder: what we ask for, what we settle for, our limit, and
 * where their wording falls. Using a rung rewrites the clause as a redline,
 * settles the flag, and shortens the risk bar. Keeping their wording asks why.
 *
 * Responsive contract:
 * - >=1210px: strip, page, and margin.
 * - <1210px: the open flag unfolds under its clause. The strip and margin go.
 * - <=640px: the page loses its side edges and type drops one step.
 *
 * Container policy: the contract is a page with a shadow. Closed flags are
 * plain rows. Only the open flag is a card.
 *
 * Fixture policy: one fictional agreement, five flags. No clocks or randomness.
 */

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {CheckIcon, ChevronDownIcon, ChevronUpIcon, CopyIcon} from 'lucide-react';

// ============= FIXTURES =============

type Level = 'high' | 'medium' | 'low';
const WEIGHT: Record<Level, number> = {high: 5, medium: 3, low: 1};
const LEVEL_WORD: Record<Level, string> = {
  high: 'High risk',
  medium: 'Medium risk',
  low: 'Low risk',
};

interface Rung {
  /** Short form shown on the ladder. */
  name: string;
  /** Wording that goes into the clause. Empty deletes the sentence. */
  text: string;
}
interface Flag {
  id: string;
  level: Level;
  title: string;
  why: string;
  section: string;
  theirs: string;
  theirsName: string;
  /** Best first: what we ask for, then what we settle for. */
  rungs: [Rung, Rung];
  limit: string;
}

const FLAGS: Flag[] = [
  {
    id: 'cap',
    level: 'high',
    title: 'Low liability cap',
    why: 'One year of fees is $412,000. A day of lost checkout during the Atlas launch would cost more.',
    section: '9.2',
    theirs: 'the fees paid in the twelve months before the claim',
    theirsName: '1× yearly fees',
    rungs: [
      {
        name: '3× yearly fees',
        text: 'three times the fees paid in the twelve months before the claim',
      },
      {
        name: '2× yearly fees',
        text: 'two times the fees paid in the twelve months before the claim',
      },
    ],
    limit: 'Never below 2×',
  },
  {
    id: 'config',
    level: 'high',
    title: 'Our mistakes are uncapped',
    why: 'New in version 4. Almost any outage can be called a configuration mistake, and then our liability has no limit.',
    section: '9.3',
    theirs: 'losses arising from a Customer Configuration Event',
    theirsName: 'Any configuration mistake',
    rungs: [
      {name: 'Fraud only', text: 'losses arising from fraud'},
      {
        name: 'Fraud or willful misconduct',
        text: 'losses arising from fraud or willful misconduct',
      },
    ],
    limit: 'Never for ordinary mistakes',
  },
  {
    id: 'notice',
    level: 'medium',
    title: 'No deadline for breach notice',
    why: 'European regulators give Kestrel 72 hours. “Undue delay” could use all of it.',
    section: '10.4',
    theirs: 'without undue delay',
    theirsName: 'No deadline',
    rungs: [
      {name: '24 hours', text: 'within twenty-four hours'},
      {name: '48 hours', text: 'within forty-eight hours'},
    ],
    limit: 'Never past 72 hours',
  },
  {
    id: 'price',
    level: 'medium',
    title: 'Open-ended price rises',
    why: 'Skylark can raise the price at any time. Moving off the platform would take about two quarters.',
    section: '12.1',
    theirs: 'at any time on thirty days’ notice',
    theirsName: 'Any time, any amount',
    rungs: [
      {
        name: 'Once a year, up to 3%',
        text: 'once in any twelve-month period, by no more than three percent',
      },
      {
        name: 'Once a year, up to 7%',
        text: 'once in any twelve-month period, by no more than seven percent',
      },
    ],
    limit: 'Never without a ceiling',
  },
  {
    id: 'assign',
    level: 'low',
    title: 'Consent needed if we are sold',
    why: 'A buyer of Kestrel would ask Skylark for permission. It is rarely refused, but it slows a deal.',
    section: '16.5',
    theirs: 'without Vendor’s prior written consent',
    theirsName: 'Always needs consent',
    rungs: [
      {
        name: 'No consent for a sale',
        text: 'without Vendor’s prior written consent, except to a buyer of its business',
      },
      {
        name: 'Consent can’t be unreasonable',
        text: 'without Vendor’s prior written consent, which will not be unreasonably withheld',
      },
    ],
    limit: 'Never a flat ban',
  },
];
const flagOf = (id: string) => FLAGS.find(flag => flag.id === id) as Flag;

interface Clause {
  number: string;
  heading: string;
  /** Contract prose. A flagged phrase is written as [[flag]]. */
  text: string;
}
const CLAUSES: Clause[] = [
  {
    number: '9.1',
    heading: 'Excluded damages',
    text: 'Neither party is liable for lost profits or for indirect or consequential damages, however they are caused.',
  },
  {
    number: '9.2',
    heading: 'Limit on liability',
    text: 'Each party’s total liability under this Agreement will not exceed [[cap]].',
  },
  {
    number: '9.3',
    heading: 'Exceptions',
    text: 'The limit in Section 9.2 does not apply to [[config]], or to a party’s obligation to pay fees when due.',
  },
  {
    number: '10.4',
    heading: 'Security incidents',
    text: 'Vendor will notify Customer of a confirmed security incident affecting Customer Data [[notice]], and will share what it knows about the cause.',
  },
  {
    number: '12.1',
    heading: 'Fees',
    text: 'Customer will pay the fees in each Order Form. Vendor may increase the fees [[price]]. Fees already paid are not affected.',
  },
  {
    number: '12.3',
    heading: 'Late payment',
    text: 'Amounts not paid within forty-five days after the invoice date accrue interest at one percent a month.',
  },
  {
    number: '16.5',
    heading: 'Assignment',
    text: 'Customer may not assign this Agreement [[assign]]. Any other attempt to assign it has no effect.',
  },
];

const REASONS = ['The client accepted this', 'Not worth the fight', 'Covered by another clause'];

type Settled = {kind: 'rung'; index: 0 | 1} | {kind: 'kept'; reason: string};
type Book = Record<string, Settled | undefined>;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, serif';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-text-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-icon-accent': 'light-dark(#5A2A54, #DDB3D6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1027)',
  '--color-accent-muted': 'light-dark(rgba(90, 42, 84, 0.09), rgba(221, 179, 214, 0.14))',
  '--color-background-body': 'light-dark(#F6F4F1, #131214)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1F1D21)',
  '--color-background-card': 'light-dark(#FFFFFF, #1F1D21)',
  '--color-text-secondary': 'light-dark(#625C61, #ADA7AE)',
  '--color-border': 'light-dark(#E5E1DC, #343138)',
  '--color-border-emphasized': 'light-dark(#CFC9C2, #4C4851)',
  '--color-neutral': 'light-dark(rgba(66, 48, 34, 0.085), rgba(238, 228, 238, 0.13))',
  '--color-overlay-hover': 'light-dark(rgba(66, 48, 34, 0.05), rgba(255, 255, 255, 0.055))',
  '--color-overlay-pressed': 'light-dark(rgba(66, 48, 34, 0.1), rgba(255, 255, 255, 0.1))',
  '--color-track': 'light-dark(#DBD5CE, #48444D)',
  '--rf-stage': 'light-dark(#ECE8E3, #121113)',
  '--rf-high': 'light-dark(#C2352B, #FF8F84)',
  '--rf-high-ink': 'light-dark(#A32219, #FFA79D)',
  '--rf-high-wash': 'light-dark(#FBDDD8, #55231F)',
  '--rf-medium': 'light-dark(#D4861A, #E3A94A)',
  '--rf-medium-ink': 'light-dark(#7E4B00, #F2C27A)',
  '--rf-medium-wash': 'light-dark(#FDEBC9, #46330F)',
  '--rf-low': 'light-dark(#3E76A8, #86B9E6)',
  '--rf-low-ink': 'light-dark(#285B89, #A5CEF2)',
  '--rf-low-wash': 'light-dark(#DCEAF6, #1E3447)',
  '--rf-ok': 'light-dark(#22683F, #88D5A5)',
  '--rf-ok-fill': 'light-dark(#3E8C5D, #5FB681)',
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
  risk: {
    display: {default: 'inline-flex', [PHONE]: 'none'},
    alignItems: 'center',
    gap: 10,
    fontSize: 14,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  riskBar: {display: 'flex', gap: 2, width: 170, height: 8},
  riskPart: {
    height: '100%',
    borderRadius: 3,
    transitionProperty: 'background-color',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  bgHigh: {backgroundColor: 'var(--rf-high)'},
  bgMedium: {backgroundColor: 'var(--rf-medium)'},
  bgLow: {backgroundColor: 'var(--rf-low)'},
  bgNone: {backgroundColor: 'var(--color-track)'},
  bgOk: {backgroundColor: 'var(--rf-ok-fill)'},
  steps: {display: 'inline-flex', alignItems: 'center'},

  // ---- stage ----
  stage: {
    minHeight: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--rf-stage)',
    paddingBlock: {default: 32, [PHONE]: 0},
    paddingInline: {default: 32, [PHONE]: 0},
  },
  desk: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '64px 640px 384px',
    columnGap: 40,
    justifyContent: 'center',
    alignItems: 'start',
  },
  deskNarrow: {display: 'block', maxWidth: 680, marginInline: 'auto'},

  strip: {position: 'sticky', insetBlockStart: 32, display: 'block', width: 64},
  stripPage: {
    position: 'relative',
    height: 268,
    borderRadius: 3,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    paddingInline: 9,
    paddingBlock: 12,
    boxSizing: 'border-box',
  },
  stripLine: {
    height: 3,
    marginBlockEnd: 5,
    borderRadius: 2,
    backgroundColor: 'var(--color-border)',
  },
  stripTick: {
    position: 'absolute',
    insetInline: 5,
    height: 10,
    padding: 0,
    borderWidth: 0,
    borderRadius: 3,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
    '::after': {content: '""', position: 'absolute', insetBlock: -7, insetInline: 0},
  },
  stripOn: {
    boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 3.5px var(--color-accent)',
  },

  paper: {
    boxSizing: 'border-box',
    paddingBlock: {default: 56, [PHONE]: 28},
    paddingInline: {default: 60, [PHONE]: 20},
    backgroundColor: 'var(--color-background-surface)',
    borderRadius: {default: 3, [PHONE]: 0},
    boxShadow: {default: 'var(--shadow-med)', [PHONE]: 'none'},
    fontFamily: SERIF,
    fontSize: {default: 17, [PHONE]: 16.5},
    lineHeight: {default: '29px', [PHONE]: '27px'},
  },
  docTitle: {
    margin: 0,
    fontFamily: SERIF,
    marginBlockEnd: 6,
    fontSize: {default: 27, [PHONE]: 23},
    lineHeight: {default: '35px', [PHONE]: '31px'},
    fontWeight: 700,
    letterSpacing: '-0.012em',
    textWrap: 'balance',
  },
  docSub: {
    margin: 0,
    fontFamily: SERIF,
    marginBlockEnd: 28,
    fontSize: 15,
    lineHeight: '23px',
    color: 'var(--color-text-secondary)',
  },
  clause: {marginBlockEnd: 20},
  clauseText: {
    margin: 0,
    fontFamily: SERIF,
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textWrap: 'pretty',
  },
  clauseHead: {fontWeight: 700},
  phrase: {
    display: 'inline',
    padding: 0,
    paddingBlock: 2,
    borderWidth: 0,
    borderRadius: 2,
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'start',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  phraseHigh: {backgroundColor: 'var(--rf-high-wash)', boxShadow: '0 2.5px 0 var(--rf-high)'},
  phraseMedium: {backgroundColor: 'var(--rf-medium-wash)', boxShadow: '0 2px 0 var(--rf-medium)'},
  phraseLow: {backgroundColor: 'var(--rf-low-wash)', boxShadow: '0 1.5px 0 var(--rf-low)'},
  phraseSettled: {backgroundColor: 'transparent'},
  phraseKept: {
    backgroundColor: 'transparent',
    textDecoration: 'underline dotted',
    textDecorationColor: 'var(--color-text-secondary)',
    textUnderlineOffset: 4,
  },
  del: {color: 'var(--rf-high-ink)', textDecoration: 'line-through', textDecorationThickness: 1.5},
  ins: {
    color: 'var(--rf-ok)',
    textDecoration: 'underline',
    textDecorationThickness: 1.5,
    textUnderlineOffset: 4,
  },
  inlineFlag: {marginBlockStart: 14, marginBlockEnd: 24, fontFamily: 'var(--font-family-body)'},

  // ---- margin ----
  margin: {position: 'relative', listStyle: 'none', margin: 0, padding: 0},
  spot: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    transitionProperty: 'transform',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
  },
  tie: {
    position: 'absolute',
    insetInlineStart: -40,
    insetBlockStart: 27,
    width: 40,
    height: 2,
    backgroundColor: 'var(--color-accent)',
  },
  closed: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    minHeight: 48,
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  closedTitle: {fontWeight: 600},
  closedNote: {fontSize: 14, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap'},
  settledNote: {color: 'var(--rf-ok)', fontWeight: 600},
  glyph: {display: 'block', width: 20, height: 20, flexShrink: 0},

  card: {
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-med)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    paddingBlock: 16,
    paddingInline: 16,
  },
  cardFlat: {boxShadow: 'none'},
  cardHead: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'start',
  },
  cardTitle: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  cardLevel: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  inkHigh: {color: 'var(--rf-high-ink)'},
  inkMedium: {color: 'var(--rf-medium-ink)'},
  inkLow: {color: 'var(--rf-low-ink)'},
  why: {margin: 0, marginBlockStart: 10, fontSize: 14.5, lineHeight: '22px', textWrap: 'pretty'},

  // ---- ladder ----
  ladder: {position: 'relative', listStyle: 'none', margin: 0, marginBlockStart: 14, padding: 0},
  rail: {
    position: 'absolute',
    insetInlineStart: 6,
    insetBlockStart: 22,
    insetBlockEnd: 22,
    width: 2,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  rung: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '14px minmax(0, 1fr) auto',
    columnGap: 12,
    alignItems: 'center',
    minHeight: 50,
  },
  node: {
    position: 'relative',
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: 'var(--radius-full)',
    borderWidth: 2.5,
    borderStyle: 'solid',
    borderColor: 'var(--rf-ok-fill)',
    backgroundColor: 'var(--color-background-surface)',
  },
  nodeOn: {backgroundColor: 'var(--rf-ok-fill)'},
  nodeTheirs: {borderColor: 'transparent', borderRadius: 3, transform: 'rotate(45deg) scale(0.86)'},
  rungLabel: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  rungName: {display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600},
  limit: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    columnGap: 10,
    alignItems: 'center',
    paddingInlineStart: 26,
    minHeight: 26,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  limitLine: {
    height: 0,
    borderBlockStartWidth: 1.5,
    borderBlockStartStyle: 'dashed',
    borderBlockStartColor: 'var(--color-border-emphasized)',
  },
  cardFoot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBlockStart: 10,
  },
  footNote: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  menuPull: {marginInlineStart: -10},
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

/** Severity by shape as well as color: octagon, triangle, circle, and a check once settled. */
function Severity({level, isSettled}: {level: Level; isSettled: boolean}) {
  if (isSettled) {
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(s.glyph)}>
        <circle cx="10" cy="10" r="8" fill="var(--rf-ok-fill)" />
        <path
          d="M6.4 10.3l2.4 2.4 4.8-5"
          fill="none"
          stroke="var(--color-background-surface)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const shape = {
    high: <path d="M6.7 2h6.6L18 6.7v6.6L13.3 18H6.7L2 13.3V6.7z" fill="var(--rf-high)" />,
    medium: (
      <path
        d="M10 2.4c.6 0 1.1.3 1.4.8l6.6 11.6c.6 1.1-.1 2.4-1.4 2.4H3.4C2.1 17.2 1.4 15.9 2 14.8L8.6 3.2c.3-.5.8-.8 1.4-.8z"
        fill="var(--rf-medium)"
      />
    ),
    low: <circle cx="10" cy="10" r="8" fill="var(--rf-low)" />,
  }[level];
  const top = level === 'medium' ? 7.4 : 5.8;
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" {...stylex.props(s.glyph)}>
      {shape}
      <path
        d={\`M10 \${top}v\${level === 'medium' ? 3.9 : 4.8}\`}
        stroke="var(--color-background-surface)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="10" cy="14.1" r="1.15" fill="var(--color-background-surface)" />
    </svg>
  );
}

interface FlagCardProps {
  flag: Flag;
  settled: Settled | undefined;
  isFlat?: boolean;
  onSettle: (settled: Settled | undefined) => void;
}

function FlagCard({flag, settled, isFlat = false, onSettle}: FlagCardProps) {
  const isKept = settled?.kind === 'kept';
  return (
    <section
      aria-label={\`\${flag.title}, section \${flag.section}\`}
      {...stylex.props(s.card, isFlat && s.cardFlat)}>
      <div {...stylex.props(s.cardHead)}>
        <Severity level={flag.level} isSettled={settled !== undefined} />
        <div>
          <h3 {...stylex.props(s.cardTitle)}>{flag.title}</h3>
          <span
            {...stylex.props(
              s.cardLevel,
              settled === undefined && flag.level === 'high' && s.inkHigh,
              settled === undefined && flag.level === 'medium' && s.inkMedium,
              settled === undefined && flag.level === 'low' && s.inkLow,
            )}>
            {settled === undefined
              ? LEVEL_WORD[flag.level]
              : isKept
                ? 'Kept their wording'
                : 'Settled'}
            , section {flag.section}
          </span>
        </div>
      </div>
      <p {...stylex.props(s.why)}>{flag.why}</p>
      <ol aria-label="Playbook positions" {...stylex.props(s.ladder)}>
        <span aria-hidden="true" {...stylex.props(s.rail)} />
        {flag.rungs.map((rung, index) => {
          const isOn = settled?.kind === 'rung' && settled.index === index;
          return (
            <li key={rung.name} {...stylex.props(s.rung)}>
              <span aria-hidden="true" {...stylex.props(s.node, isOn && s.nodeOn)} />
              <span>
                <span {...stylex.props(s.rungLabel)}>{index === 0 ? 'Ask for' : 'Settle for'}</span>
                <span {...stylex.props(s.rungName)}>{rung.name}</span>
              </span>
              {isOn ? (
                <span role="status" {...stylex.props(s.closedNote, s.settledNote)}>
                  In the clause
                </span>
              ) : (
                <Button
                  label={\`Use \${rung.name}\`}
                  size="sm"
                  variant={index === 0 && settled === undefined ? 'primary' : 'secondary'}
                  onClick={() => onSettle({kind: 'rung', index: index as 0 | 1})}>
                  Use this
                </Button>
              )}
            </li>
          );
        })}
        <li {...stylex.props(s.limit)}>
          {flag.limit}
          <span aria-hidden="true" {...stylex.props(s.limitLine)} />
        </li>
        <li {...stylex.props(s.rung)}>
          <span
            aria-hidden="true"
            {...stylex.props(
              s.node,
              s.nodeTheirs,
              flag.level === 'high' && s.bgHigh,
              flag.level === 'medium' && s.bgMedium,
              flag.level === 'low' && s.bgLow,
            )}
          />
          <span>
            <span {...stylex.props(s.rungLabel)}>They wrote</span>
            <span {...stylex.props(s.rungName)}>{flag.theirsName}</span>
          </span>
        </li>
      </ol>
      <div {...stylex.props(s.cardFoot)}>
        {settled === undefined ? (
          <span {...stylex.props(s.menuPull)}>
            <DropdownMenu
              button={{label: 'Keep their wording', size: 'sm', variant: 'ghost'}}
              items={REASONS.map(reason => ({
                label: reason,
                onClick: () => onSettle({kind: 'kept', reason}),
              }))}
            />
          </span>
        ) : (
          <>
            <span {...stylex.props(s.footNote)}>
              {settled.kind === 'kept' ? settled.reason : 'Added to the redlines'}
            </span>
            <Button label="Undo" size="sm" variant="ghost" onClick={() => onSettle(undefined)} />
          </>
        )}
      </div>
    </section>
  );
}

const GAP = 6;

// ============= PAGE =============

export default function RiskFlagAnnotations() {
  const hasMargin = useMediaQuery('(min-width: 1210px)', true);
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [book, setBook] = useState<Book>({notice: {kind: 'rung', index: 1}});
  const [active, setActive] = useState<string | null>('cap');
  const [isCopied, setIsCopied] = useState(false);
  const paperRef = useRef<HTMLElement>(null);
  const spots = useRef(new Map<string, HTMLLIElement>());
  const [tops, setTops] = useState<Record<string, number>>({});
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [height, setHeight] = useState(0);

  /** The open flag sits level with its words. The rest give way, up or down. */
  const arrange = useCallback(() => {
    const paper = paperRef.current;
    if (!paper) return;
    const paperTop = paper.getBoundingClientRect().top;
    const want: number[] = [];
    const tall: number[] = [];
    const share: Record<string, number> = {};
    FLAGS.forEach(flag => {
      const words = document.getElementById(\`flag-\${flag.id}\`);
      const y = words ? words.getClientRects()[0].top - paperTop : 0;
      want.push(Math.max(0, y - 14));
      tall.push(spots.current.get(flag.id)?.offsetHeight ?? 48);
      share[flag.id] = y / paper.offsetHeight;
    });
    const at = [...want];
    const pinned = Math.max(
      0,
      FLAGS.findIndex(flag => flag.id === active),
    );
    for (let i = pinned - 1; i >= 0; i--) at[i] = Math.min(want[i], at[i + 1] - tall[i] - GAP);
    if (at[0] < 0) at[0] = 0;
    for (let i = 1; i < FLAGS.length; i++)
      if (i !== pinned || at[i] < at[i - 1] + tall[i - 1] + GAP)
        at[i] = Math.max(at[i], at[i - 1] + tall[i - 1] + GAP);
    setTops(Object.fromEntries(FLAGS.map((flag, index) => [flag.id, Math.round(at[index])])));
    setMarks(share);
    setHeight(at[FLAGS.length - 1] + tall[FLAGS.length - 1]);
  }, [active]);

  useLayoutEffect(() => {
    if (!hasMargin) return undefined;
    arrange();
    const observer = new ResizeObserver(arrange);
    if (paperRef.current) observer.observe(paperRef.current);
    spots.current.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [arrange, hasMargin, book]);

  const settledCount = FLAGS.filter(flag => book[flag.id] !== undefined).length;
  const highLeft = FLAGS.filter(
    flag => book[flag.id] === undefined && flag.level === 'high',
  ).length;
  const redlines = FLAGS.filter(flag => book[flag.id]?.kind === 'rung');

  const settle = (id: string, settled: Settled | undefined) => {
    setBook(map => ({...map, [id]: settled}));
    setIsCopied(false);
  };
  const show = (id: string) => {
    setActive(id);
    window.setTimeout(
      () =>
        document
          .getElementById(\`flag-\${id}\`)
          ?.scrollIntoView({block: 'center', behavior: 'smooth'}),
      30,
    );
  };
  const step = (by: 1 | -1) => {
    const at = FLAGS.findIndex(flag => flag.id === active);
    show(FLAGS[(at + by + FLAGS.length) % FLAGS.length].id);
  };

  const copy = () => {
    const text = redlines
      .map(flag => {
        const settled = book[flag.id];
        const next = settled?.kind === 'rung' ? flag.rungs[settled.index].text : '';
        return \`Section \${flag.section}\\nDelete: \${flag.theirs}\\nInsert: \${next}\`;
      })
      .join('\\n\\n');
    void navigator.clipboard?.writeText(text);
    setIsCopied(true);
  };

  const renderClause = (clause: Clause): ReactNode => {
    const parts = clause.text.split(/\\[\\[(\\w+)\\]\\]/);
    return parts.map((part, index) => {
      if (index % 2 === 0) return part;
      const flag = flagOf(part);
      const settled = book[part];
      const isOn = active === part;
      const isOpenFlag = settled === undefined;
      const toggle = () => setActive(isOn && !hasMargin ? null : part);
      return (
        // A span, because a button would not wrap with the sentence.
        <span
          key={part}
          id={\`flag-\${part}\`}
          role="button"
          tabIndex={0}
          aria-pressed={isOn}
          onClick={toggle}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            toggle();
          }}
          {...stylex.props(
            s.phrase,
            isOpenFlag && flag.level === 'high' && s.phraseHigh,
            isOpenFlag && flag.level === 'medium' && s.phraseMedium,
            isOpenFlag && flag.level === 'low' && s.phraseLow,
            settled?.kind === 'rung' && s.phraseSettled,
            settled?.kind === 'kept' && s.phraseKept,
          )}>
          {settled?.kind === 'rung' ? (
            <>
              <del {...stylex.props(s.del)}>{flag.theirs}</del>{' '}
              <ins {...stylex.props(s.ins)}>{flag.rungs[settled.index].text}</ins>
            </>
          ) : (
            flag.theirs
          )}
        </span>
      );
    });
  };

  const noteOf = (flag: Flag): string => {
    const settled = book[flag.id];
    if (settled === undefined) return '';
    return settled.kind === 'kept' ? 'Kept' : flag.rungs[settled.index].name;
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
                  Skylark MSA, version 4
                </Heading>
                <span {...stylex.props(s.sub)}>
                  {settledCount === FLAGS.length
                    ? 'Every flag is settled'
                    : \`\${settledCount} of \${FLAGS.length} flags settled\`}
                </span>
              </div>
              <span {...stylex.props(s.risk)}>
                {highLeft === 0
                  ? 'No high risks left'
                  : highLeft === 1
                    ? '1 high risk left'
                    : \`\${highLeft} high risks left\`}
                <span aria-hidden="true" {...stylex.props(s.riskBar)}>
                  {FLAGS.map(flag => {
                    const isLive = book[flag.id] === undefined;
                    return (
                      <span
                        key={flag.id}
                        style={{flexGrow: WEIGHT[flag.level]}}
                        {...stylex.props(
                          s.riskPart,
                          s.bgNone,
                          isLive && flag.level === 'high' && s.bgHigh,
                          isLive && flag.level === 'medium' && s.bgMedium,
                          isLive && flag.level === 'low' && s.bgLow,
                        )}
                      />
                    );
                  })}
                </span>
              </span>
              <span {...stylex.props(s.steps)}>
                <IconButton
                  label="Previous flag"
                  variant="ghost"
                  icon={<Icon icon={ChevronUpIcon} size="sm" />}
                  onClick={() => step(-1)}
                />
                <IconButton
                  label="Next flag"
                  variant="ghost"
                  icon={<Icon icon={ChevronDownIcon} size="sm" />}
                  onClick={() => step(1)}
                />
              </span>
              {isPhone ? (
                <IconButton
                  label={isCopied ? 'Copied' : 'Copy redlines'}
                  variant="primary"
                  isDisabled={redlines.length === 0}
                  icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
                  onClick={copy}
                />
              ) : (
                <Button
                  label={
                    isCopied
                      ? 'Copied'
                      : redlines.length === 1
                        ? 'Copy 1 redline'
                        : \`Copy \${redlines.length} redlines\`
                  }
                  variant="primary"
                  isDisabled={redlines.length === 0}
                  icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
                  onClick={copy}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Contract">
            <div {...stylex.props(s.stage)}>
              <div
                {...stylex.props(s.desk, !hasMargin && s.deskNarrow)}
                style={hasMargin ? {minHeight: height} : undefined}>
                {hasMargin && (
                  <nav aria-label="Flags on this page" {...stylex.props(s.strip)}>
                    <div {...stylex.props(s.stripPage)}>
                      {Array.from({length: 30}, (_, index) => (
                        <div
                          key={index}
                          aria-hidden="true"
                          {...stylex.props(s.stripLine)}
                          style={{width: index % 5 === 4 ? '58%' : '100%'}}
                        />
                      ))}
                      {FLAGS.map(flag => {
                        const isLive = book[flag.id] === undefined;
                        return (
                          <button
                            key={flag.id}
                            type="button"
                            aria-label={\`\${flag.title}, \${LEVEL_WORD[flag.level].toLowerCase()}\`}
                            onClick={() => show(flag.id)}
                            style={{insetBlockStart: \`\${(marks[flag.id] ?? 0) * 100}%\`}}
                            {...stylex.props(
                              s.stripTick,
                              s.bgOk,
                              isLive && flag.level === 'high' && s.bgHigh,
                              isLive && flag.level === 'medium' && s.bgMedium,
                              isLive && flag.level === 'low' && s.bgLow,
                              active === flag.id && s.stripOn,
                            )}
                          />
                        );
                      })}
                    </div>
                  </nav>
                )}
                <article ref={paperRef} aria-label="Agreement" {...stylex.props(s.paper)}>
                  <h2 {...stylex.props(s.docTitle)}>Cloud Master Services Agreement</h2>
                  <p {...stylex.props(s.docSub)}>
                    Skylark Cloud, Inc. (“Vendor”) and Kestrel Labs, Inc. (“Customer”)
                  </p>
                  {CLAUSES.map(clause => {
                    const inline = hasMargin
                      ? undefined
                      : FLAGS.find(flag => flag.section === clause.number && flag.id === active);
                    return (
                      <div key={clause.number} {...stylex.props(s.clause)}>
                        <p {...stylex.props(s.clauseText)}>
                          <span {...stylex.props(s.clauseHead)}>
                            {clause.number} {clause.heading}.
                          </span>{' '}
                          {renderClause(clause)}
                        </p>
                        {inline && (
                          <div {...stylex.props(s.inlineFlag)}>
                            <FlagCard
                              isFlat
                              flag={inline}
                              settled={book[inline.id]}
                              onSettle={settled => settle(inline.id, settled)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </article>
                {hasMargin && (
                  <ul aria-label="Flags" {...stylex.props(s.margin)}>
                    {FLAGS.map(flag => {
                      const isOn = active === flag.id;
                      const settled = book[flag.id];
                      return (
                        <li
                          key={flag.id}
                          ref={node => {
                            if (node) spots.current.set(flag.id, node);
                            else spots.current.delete(flag.id);
                          }}
                          style={{transform: \`translateY(\${tops[flag.id] ?? 0}px)\`}}
                          {...stylex.props(s.spot)}>
                          {isOn ? (
                            <>
                              <span aria-hidden="true" {...stylex.props(s.tie)} />
                              <FlagCard
                                flag={flag}
                                settled={settled}
                                onSettle={next => settle(flag.id, next)}
                              />
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActive(flag.id)}
                              {...stylex.props(s.closed)}>
                              <Severity level={flag.level} isSettled={settled !== undefined} />
                              <span {...stylex.props(s.closedTitle)}>{flag.title}</span>
                              <span
                                {...stylex.props(
                                  s.closedNote,
                                  settled !== undefined && s.settledNote,
                                )}>
                                {noteOf(flag)}
                              </span>
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};