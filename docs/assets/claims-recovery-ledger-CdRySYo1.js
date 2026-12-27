var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Claims Recovery Ledger — a health plan's payment team gets back money it
 * overpaid to providers, one case at a time.
 *
 * Frame: LayoutHeader (mark, title, search) | LayoutContent: headline, recovery
 * funnel, ledger. Rows open in place to a stage timeline, the evidence, and the
 * one next step. There is no side panel.
 *
 * One case list drives everything. Moving a case forward grows the next funnel
 * stage, raises its expected amount, and changes the headline. Posting a
 * repayment moves the case to Recovered.
 *
 * Responsive contract:
 * - >=900px: all ledger columns; the timeline runs left to right.
 * - <900px: the reason column goes; it stays in the open row.
 * - <=640px: rows show provider, amount, and stage; the timeline runs top to
 *   bottom and the funnel shows short labels. Nothing pans sideways.
 *
 * Container policy: one bordered panel for the funnel, one for the ledger.
 *
 * Fixture policy: fixed cases, dates, and cents. No clocks or randomness.
 */

import {Fragment, useMemo, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, ChevronRightIcon, FileTextIcon, PaperclipIcon, SearchIcon} from 'lucide-react';

// ============= DATA =============

/** Stage index 0 to 4. Recovered is the last one. */
const STAGES = [
  {label: 'Found', short: 'Found', odds: 0.35, next: 'Send notice'},
  {label: 'Notice sent', short: 'Notice', odds: 0.55, next: 'Record agreement'},
  {label: 'Provider agreed', short: 'Agreed', odds: 0.75, next: 'Schedule repayment'},
  {label: 'Repayment scheduled', short: 'Scheduled', odds: 0.92, next: 'Post repayment'},
  {label: 'Recovered', short: 'Recovered', odds: 1, next: ''},
];
const RECOVERED = 4;
const TODAY = 'Jul 8';

interface Doc {
  name: string;
  isAttached: boolean;
}

interface Claim {
  id: string;
  provider: string;
  claim: string;
  reason: string;
  /** Plain account of what went wrong. */
  story: string;
  /** Days since the overpayment was found. */
  days: number;
  cents: number;
  stage: number;
  isWrittenOff?: boolean;
  /** Date each reached stage started. */
  dates: string[];
  /** When the next stage is due. */
  due: string;
  docs: Doc[];
}

const has = (name: string): Doc => ({name, isAttached: true});
const needs = (name: string): Doc => ({name, isAttached: false});

const CLAIMS: Claim[] = [
  {id: 'R-2041', provider: 'St. Brannoc Regional', claim: '88-41207', reason: 'Wrong rate', story: 'A 12-day stay was paid at the 2024 rate. The contract moved to the new rate in January.', days: 74, cents: 14823019, stage: 1, dates: ['Apr 25', 'May 12'], due: 'Jul 11', docs: [has('Contract rate sheet'), has('Original payment'), has('Corrected price')]},
  {id: 'R-2058', provider: 'Lakeside Orthopedics', claim: '88-43910', reason: 'Paid twice', story: 'The same knee replacement was billed by the surgeon and by the clinic, and both were paid.', days: 52, cents: 2466000, stage: 2, dates: ['May 17', 'May 29', 'Jun 26'], due: 'Jul 15', docs: [has('Both payments'), has('Provider reply')]},
  {id: 'R-2063', provider: 'Harrow Imaging', claim: '88-44122', reason: 'Other insurer pays first', story: 'The patient has cover through a spouse. That plan should have paid first.', days: 96, cents: 1890540, stage: 3, dates: ['Apr 3', 'Apr 14', 'May 20', 'Jun 18'], due: 'Jul 20', docs: [has('Proof of other cover'), has('Provider reply'), has('Repayment plan')]},
  {id: 'R-2079', provider: 'Alder Creek Surgery Center', claim: '88-45533', reason: 'Billing code', story: 'Two procedures were billed apart. They are one procedure under the coding rules.', days: 18, cents: 1248000, stage: 0, dates: ['Jun 20'], due: 'Jul 10', docs: [has('Coding review'), needs('Operating notes')]},
  {id: 'R-2036', provider: 'Meridian Home Health', claim: '88-40618', reason: 'Cover had ended', story: 'Six visits were paid after the patient left the plan on February 28.', days: 131, cents: 1104800, stage: 1, dates: ['Feb 27', 'Mar 16'], due: 'Overdue', docs: [has('Membership record'), has('Visit list')]},
  {id: 'R-2066', provider: 'Northgate Cardiology', claim: '88-44307', reason: 'Paid twice', story: 'A resubmitted claim was paid without cancelling the first.', days: 47, cents: 911874, stage: 0, dates: ['May 22'], due: 'Overdue', docs: [needs('Both payments'), needs('Claim history')]},
  {id: 'R-2039', provider: 'Corbel Dialysis Group', claim: '88-41077', reason: 'Wrong rate', story: 'Weekly treatments were paid at the out-of-network rate for one month.', days: 124, cents: 761283, stage: 3, dates: ['Mar 6', 'Mar 18', 'Apr 30', 'Jun 9'], due: 'Jul 14', docs: [has('Network agreement'), has('Provider reply'), has('Repayment plan')]},
  {id: 'R-2070', provider: 'Tidewater Family Practice', claim: '88-44861', reason: 'Billing code', story: 'Short visits were billed as long ones. A sample of 40 charts confirms it.', days: 39, cents: 690512, stage: 1, dates: ['May 30', 'Jun 15'], due: 'Jul 24', docs: [has('Chart sample'), has('Coding review')]},
  {id: 'R-2048', provider: 'Quillfeather Pediatrics', claim: '88-42254', reason: 'Other insurer pays first', story: 'A second plan covers this child and should have paid first.', days: 83, cents: 437790, stage: 2, dates: ['Apr 16', 'Apr 28', 'Jun 2'], due: 'Jul 12', docs: [has('Proof of other cover'), has('Provider reply')]},
  {id: 'R-2081', provider: 'Fenwick Physical Therapy', claim: '88-45718', reason: 'Paid twice', story: 'One invoice was uploaded twice on the same day.', days: 12, cents: 321455, stage: 0, dates: ['Jun 26'], due: 'Jul 16', docs: [has('Both payments'), has('Upload log')]},
  {id: 'R-2061', provider: 'Ossian Pharmacy', claim: '88-44015', reason: 'Wrong rate', story: 'The refill was priced as a brand drug, but the generic was dispensed.', days: 101, cents: 225000, stage: 3, dates: ['Mar 29', 'Apr 11', 'May 8', 'Jun 1'], due: 'Jul 9', docs: [has('Dispensing record'), has('Provider reply'), has('Repayment plan')]},
  {id: 'R-2068', provider: 'Pinnacle Anesthesia', claim: '88-44590', reason: 'Billing code', story: 'Time units were counted from admission, not from the start of the procedure.', days: 44, cents: 173328, stage: 2, dates: ['May 25', 'Jun 8', 'Jun 30'], due: 'Jul 18', docs: [has('Procedure times'), has('Provider reply')]},
  {id: 'R-2084', provider: 'Marrow Street Clinic', claim: '88-45902', reason: 'Cover had ended', story: 'One visit was paid three days after cover ended.', days: 6, cents: 84260, stage: 0, dates: ['Jul 2'], due: 'Jul 22', docs: [has('Membership record')]},
  {id: 'R-2022', provider: 'Bellweather Hospital', claim: '88-38840', reason: 'Paid twice', story: 'An emergency visit was paid to the hospital and again to its billing agent.', days: 118, cents: 3812060, stage: 4, dates: ['Mar 12', 'Mar 20', 'Apr 17', 'May 11', 'Jun 24'], due: '', docs: [has('Both payments'), has('Bank receipt')]},
  {id: 'R-2027', provider: 'Sable Point Radiology', claim: '88-39415', reason: 'Wrong rate', story: 'Scans were paid at the hospital rate instead of the clinic rate.', days: 109, cents: 1940225, stage: 4, dates: ['Mar 21', 'Apr 2', 'Apr 29', 'May 22', 'Jul 1'], due: '', docs: [has('Contract rate sheet'), has('Bank receipt')]},
  {id: 'R-2031', provider: 'Junction Urgent Care', claim: '88-39977', reason: 'Billing code', story: 'Supplies were billed apart from the visit that already covers them.', days: 97, cents: 512075, stage: 4, dates: ['Apr 2', 'Apr 13', 'May 6', 'Jun 3', 'Jul 6'], due: '', docs: [has('Coding review'), has('Bank receipt')]},
  {id: 'R-2019', provider: 'Copperline Ambulance', claim: '88-37702', reason: 'Other insurer pays first', story: 'The other insurer closed the window to bill, so the money cannot be moved.', days: 162, cents: 286400, stage: 1, isWrittenOff: true, dates: ['Jan 27', 'Feb 10'], due: '', docs: [has('Proof of other cover'), has('Refusal letter')]},
];

const REASONS = ['Paid twice', 'Wrong rate', 'Billing code', 'Other insurer pays first', 'Cover had ended'];

type View = 'open' | 'recovered' | 'lost';

function money(cents: number): string {
  return (cents / 100).toLocaleString('en-US', {style: 'currency', currency: 'USD'});
}
function shortMoney(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1000) return \`$\${(dollars / 1000).toFixed(dollars >= 100000 ? 0 : 1)}K\`;
  return \`$\${dollars.toFixed(0)}\`;
}
function expected(claim: Claim): number {
  return claim.isWrittenOff ? 0 : Math.round(claim.cents * STAGES[claim.stage].odds);
}
function viewOf(claim: Claim): View {
  if (claim.isWrittenOff) return 'lost';
  return claim.stage === RECOVERED ? 'recovered' : 'open';
}
function total(claims: Claim[]): number {
  return claims.reduce((sum, claim) => sum + claim.cents, 0);
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const MEDIUM = '@media (min-width: 641px) and (max-width: 899px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const HOVER = '@media (hover: hover)';

const brandVars = {
  '--cr-brand': 'light-dark(#0B7A75, #4CC9BF)',
  '--cr-on-brand': 'light-dark(#FFFFFF, #06201F)',
  '--cr-flow-1': 'light-dark(#BFE3DF, #1D4846)',
  '--cr-flow-2': 'light-dark(#97D0CA, #22605C)',
  '--cr-flow-3': 'light-dark(#62B5AD, #2A7B76)',
  '--cr-flow-4': 'light-dark(#2F9891, #369A93)',
  '--cr-flow-5': 'light-dark(#0B7A75, #4CC9BF)',
  '--cr-late': 'light-dark(#B4231F, #FF9A92)',
  '--cr-track': 'light-dark(#DDE4EC, #3F4045)',
} as CSSProperties;

const FLOWS = ['var(--cr-flow-1)', 'var(--cr-flow-2)', 'var(--cr-flow-3)', 'var(--cr-flow-4)', 'var(--cr-flow-5)'];

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)'},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  search: {width: {default: 260, [COMPACT]: 150}},
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-5)',
    maxWidth: 1240,
    marginInline: 'auto',
    padding: {default: 'var(--spacing-6)', [COMPACT]: 'var(--spacing-4)'},
  },
  panel: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
    overflow: 'hidden',
  },
  headline: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 28, [COMPACT]: 24},
    lineHeight: {default: '36px', [COMPACT]: '32px'},
    fontWeight: 600,
    letterSpacing: '-0.015em',
    fontVariantNumeric: 'tabular-nums',
    textWrap: 'balance',
  },
  brandText: {color: 'var(--cr-brand)'},
  note: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)', margin: 0},

  // ---- funnel ----
  funnel: {position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))'},
  funnelShape: {
    position: 'absolute',
    insetInline: 0,
    top: {default: 84, [COMPACT]: 64},
    height: {default: 108, [COMPACT]: 88},
    width: '100%',
    pointerEvents: 'none',
  },
  flow: {
    transitionProperty: 'opacity',
    transitionDuration: {default: '240ms', [REDUCED]: '0ms'},
  },
  flowDim: {opacity: 0.35},
  stage: {
    appearance: 'none',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    height: {default: 240, [COMPACT]: 200},
    minWidth: 0,
    paddingBlock: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    paddingInline: {default: 'var(--spacing-4)', [COMPACT]: 6},
    borderWidth: 0,
    borderInlineStartWidth: {default: 1, ':first-of-type': 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
  },
  stageOn: {backgroundColor: 'var(--color-background-muted)'},
  stageName: {
    display: 'block',
    fontSize: {default: 13, [COMPACT]: 12},
    lineHeight: {default: '20px', [COMPACT]: '16px'},
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  stageValue: {
    display: 'block',
    fontSize: {default: 20, [COMPACT]: 15},
    lineHeight: {default: '28px', [COMPACT]: '20px'},
    fontWeight: 600,
    letterSpacing: '-0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  stageHere: {
    fontSize: {default: 13, [COMPACT]: 12},
    lineHeight: {default: '20px', [COMPACT]: '16px'},
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- ledger ----
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-3)',
  },
  toolbarEnd: {marginInlineStart: {default: 'auto', [COMPACT]: -8}, display: 'flex', gap: 'var(--spacing-2)', alignItems: 'center'},
  row: {
    appearance: 'none',
    display: 'grid',
    width: '100%',
    gridTemplateColumns: {
      default: '16px minmax(0, 1.5fr) minmax(0, 1fr) 168px 72px 120px 112px',
      [MEDIUM]: '16px minmax(0, 1fr) 150px 64px 112px 104px',
      [COMPACT]: '16px minmax(0, 1fr) auto',
    },
    alignItems: 'center',
    columnGap: {default: 'var(--spacing-4)', [COMPACT]: 'var(--spacing-3)'},
    minHeight: 56,
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    paddingBlock: 'var(--spacing-2)',
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
  },
  rowButton: {
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  headRow: {
    minHeight: 36,
    paddingBlock: 0,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  wide: {display: {default: 'block', [COMPACT]: 'none'}},
  widest: {display: {default: 'block', '@media (max-width: 899px)': 'none'}},
  chevron: {
    display: 'grid',
    placeItems: 'center',
    color: 'var(--color-text-secondary)',
    transitionProperty: 'transform',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  chevronOpen: {transform: 'rotate(90deg)'},
  provider: {
    display: 'block',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sub: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  clip: {minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  number: {textAlign: 'end', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  strong: {fontWeight: 600},
  dim: {color: 'var(--color-text-secondary)'},
  late: {color: 'var(--cr-late)', fontWeight: 500},
  pips: {display: 'flex', gap: 3, marginBlockEnd: 4},
  pip: {height: 5, flexGrow: 1, borderRadius: 3, backgroundColor: 'var(--cr-track)'},
  pipOn: {backgroundColor: 'var(--cr-brand)'},
  pipLost: {backgroundColor: 'var(--color-data-neutral)'},
  onlyCompact: {display: {default: 'none', [COMPACT]: 'block'}},

  // ---- open row ----
  open: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) 280px', '@media (max-width: 899px)': 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-5)',
    paddingBlockStart: 'var(--spacing-2)',
    paddingBlockEnd: 'var(--spacing-5)',
    paddingInlineStart: {default: 52, [COMPACT]: 'var(--spacing-4)'},
    paddingInlineEnd: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
  },
  openTint: {backgroundColor: 'var(--color-background-muted)'},
  story: {fontSize: 14, lineHeight: '20px', margin: 0, maxWidth: 620, textWrap: 'pretty'},
  storySlot: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-5)', minWidth: 0},
  timeline: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(5, minmax(0, 1fr))', [COMPACT]: 'minmax(0, 1fr)'},
  },
  step: {
    position: 'relative',
    display: 'flex',
    flexDirection: {default: 'column', [COMPACT]: 'row'},
    gap: {default: 'var(--spacing-2)', [COMPACT]: 'var(--spacing-3)'},
    paddingInlineEnd: {default: 'var(--spacing-2)', [COMPACT]: 0},
    minHeight: {default: 0, [COMPACT]: 48},
  },
  stepLine: {
    position: 'absolute',
    backgroundColor: 'var(--cr-track)',
    insetInlineStart: {default: 24, [COMPACT]: 9},
    insetInlineEnd: {default: 4, [COMPACT]: 'auto'},
    top: {default: 9, [COMPACT]: 24},
    bottom: {default: 'auto', [COMPACT]: 4},
    height: {default: 2, [COMPACT]: 'auto'},
    width: {default: 'auto', [COMPACT]: 2},
    borderRadius: 1,
  },
  stepLineOn: {backgroundColor: 'var(--cr-brand)'},
  stepDot: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    flexShrink: 0,
    borderRadius: 'var(--radius-full)',
    boxShadow: 'inset 0 0 0 2px var(--cr-track)',
    color: 'var(--cr-on-brand)',
  },
  stepDone: {backgroundColor: 'var(--cr-brand)', boxShadow: 'none'},
  stepNow: {boxShadow: 'inset 0 0 0 6px var(--cr-brand)'},
  stepName: {display: 'block', fontSize: 13, lineHeight: '20px', fontWeight: 500},
  stepNameLater: {color: 'var(--color-text-secondary)', fontWeight: 400},
  stepDate: {
    display: 'block',
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  aside: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3)'},
  docs: {listStyle: 'none', margin: 0, padding: 0},
  doc: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    minHeight: 40,
    fontSize: 14,
    lineHeight: '20px',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  docName: {marginInlineEnd: 'auto', minWidth: 0},
  docMissing: {color: 'var(--color-text-secondary)'},
  actions: {display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-2)', alignItems: 'center'},
  notice: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  empty: {
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    paddingBlock: 'var(--spacing-6)',
  },
});

// ============= FUNNEL =============

interface FunnelProps {
  claims: Claim[];
  selected: number | null;
  isCompact: boolean;
  onSelect: (stage: number) => void;
}

/** Height is the money that ever reached the stage, so it can only narrow. */
function RecoveryFunnel({claims, selected, isCompact, onSelect}: FunnelProps) {
  const reached = STAGES.map((_, i) => total(claims.filter(claim => claim.stage >= i)));
  const peak = Math.max(1, reached[0]);
  const half = reached.map(cents => Math.max(1.5, (cents / peak) * 50));
  // Each band holds its own width, then eases into the next stage's width.
  const bands = STAGES.map((stage, i) => {
    const x0 = i * 20;
    const x1 = x0 + 20;
    const a = half[i];
    const b = i < STAGES.length - 1 ? half[i + 1] : a;
    const hold = x0 + 9;
    const mid = (hold + x1) / 2;
    return {
      key: stage.label,
      d: \`M\${x0} \${50 - a}H\${hold}C\${mid} \${50 - a} \${mid} \${50 - b} \${x1} \${50 - b}V\${50 + b}C\${mid} \${50 + b} \${mid} \${50 + a} \${hold} \${50 + a}H\${x0}Z\`,
    };
  });
  return (
    <div role="group" aria-label="Recovery funnel" {...stylex.props(s.funnel)}>
      {STAGES.map((stage, i) => {
        const here = claims.filter(claim => claim.stage === i && !claim.isWrittenOff);
        const isOn = selected === i;
        return (
          <button
            key={stage.label}
            type="button"
            aria-pressed={isOn}
            aria-label={\`\${stage.label}: \${money(reached[i])} got this far, \${here.length} cases here now\`}
            onClick={() => onSelect(i)}
            {...stylex.props(s.stage, isOn && s.stageOn)}>
            <span>
              <span {...stylex.props(s.stageName)}>{isCompact ? stage.short : stage.label}</span>
              <span {...stylex.props(s.stageValue)}>{shortMoney(reached[i])}</span>
            </span>
            <span {...stylex.props(s.stageHere)}>
              {here.length} {here.length === 1 ? 'case' : 'cases'}
              {i === RECOVERED || isCompact ? '' : ' here'}
            </span>
          </button>
        );
      })}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.funnelShape)}>
        {bands.map((band, i) => (
          <path
            key={band.key}
            d={band.d}
            fill={FLOWS[i]}
            {...stylex.props(s.flow, selected !== null && selected !== i && s.flowDim)}
          />
        ))}
      </svg>
    </div>
  );
}

// ============= ROW =============

function StageTimeline({claim}: {claim: Claim}) {
  return (
    <ol aria-label="Stages" {...stylex.props(s.timeline)}>
      {STAGES.map((stage, i) => {
        const isDone = i < claim.stage || claim.stage === RECOVERED;
        const isNow = i === claim.stage && !isDone;
        const isNext = i === claim.stage + 1 && !claim.isWrittenOff;
        const date = claim.dates[i] ?? (isNext ? (claim.due === 'Overdue' ? 'Overdue' : \`Due \${claim.due}\`) : '');
        return (
          <li key={stage.label} aria-current={isNow ? 'step' : undefined} {...stylex.props(s.step)}>
            {i < STAGES.length - 1 && <span {...stylex.props(s.stepLine, i < claim.stage && s.stepLineOn)} />}
            <span {...stylex.props(s.stepDot, isDone && s.stepDone, isNow && s.stepNow)}>
              {isDone && <Icon icon={CheckIcon} size="xsm" color="inherit" />}
            </span>
            <span>
              <span {...stylex.props(s.stepName, !isDone && !isNow && s.stepNameLater)}>{stage.label}</span>
              <span {...stylex.props(s.stepDate, date === 'Overdue' && s.late)}>{date}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

interface OpenCaseProps {
  claim: Claim;
  onAdvance: () => void;
  onAttach: (name: string) => void;
  onWriteOff: () => void;
}

function OpenCase({claim, onAdvance, onAttach, onWriteOff}: OpenCaseProps) {
  const missing = claim.docs.filter(doc => !doc.isAttached).length;
  const isOpen = viewOf(claim) === 'open';
  return (
    <div {...stylex.props(s.open, s.openTint)}>
      <div {...stylex.props(s.storySlot)}>
        <p {...stylex.props(s.story)}>{claim.story}</p>
        <StageTimeline claim={claim} />
        {isOpen && (
          <div {...stylex.props(s.actions)}>
            <Button
              label={claim.stage === 3 ? \`Post \${money(claim.cents)}\` : STAGES[claim.stage].next}
              variant="primary"
              isDisabled={missing > 0}
              onClick={onAdvance}
            />
            <Button label="Write off" variant="ghost" onClick={onWriteOff} />
            {missing > 0 && (
              <span {...stylex.props(s.note)}>
                Attach {missing === 1 ? 'the missing file' : \`\${missing} files\`} first.
              </span>
            )}
          </div>
        )}
      </div>
      <div {...stylex.props(s.aside)}>
        <ul aria-label="Evidence" {...stylex.props(s.docs)}>
          {claim.docs.map(doc => (
            <li key={doc.name} {...stylex.props(s.doc)}>
              <Icon icon={FileTextIcon} size="sm" color={doc.isAttached ? 'primary' : 'disabled'} />
              <span {...stylex.props(s.docName, !doc.isAttached && s.docMissing)}>{doc.name}</span>
              {doc.isAttached ? (
                <Icon icon={CheckIcon} size="sm" color="success" label="Attached" />
              ) : (
                <Button
                  label={\`Attach \${doc.name}\`}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={PaperclipIcon} size="xsm" color="inherit" />}
                  onClick={() => onAttach(doc.name)}>
                  Attach
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function ClaimsRecoveryLedger() {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [claims, setClaims] = useState(CLAIMS);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('open');
  const [stage, setStage] = useState<number | null>(null);
  const [reason, setReason] = useState('all');
  const [sort, setSort] = useState('amount');
  const [openId, setOpenId] = useState<string | null>('R-2041');
  const [notice, setNotice] = useState<{text: string; before: Claim[]} | null>(null);

  const open = claims.filter(claim => viewOf(claim) === 'open');
  const owed = total(open);
  const likely = open.reduce((sum, claim) => sum + expected(claim), 0);
  const recovered = total(claims.filter(claim => viewOf(claim) === 'recovered'));
  const slow = total(open.filter(claim => claim.days > 60));

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return claims
      .filter(claim => viewOf(claim) === view)
      .filter(claim => stage === null || claim.stage === stage)
      .filter(claim => reason === 'all' || claim.reason === reason)
      .filter(claim => \`\${claim.provider} \${claim.id} \${claim.claim}\`.toLowerCase().includes(text))
      .sort((a, b) => (sort === 'amount' ? b.cents - a.cents : b.days - a.days));
  }, [claims, query, view, stage, reason, sort]);

  const change = (id: string, text: string, patch: Partial<Claim>) => {
    setNotice({text, before: claims});
    setClaims(current => current.map(claim => (claim.id === id ? {...claim, ...patch} : claim)));
  };
  const advance = (claim: Claim) => {
    const next = claim.stage + 1;
    const text =
      next === RECOVERED
        ? \`\${money(claim.cents)} from \${claim.provider} is recovered\`
        : \`\${claim.provider}: \${STAGES[next].label.toLowerCase()}\`;
    change(claim.id, text, {
      stage: next,
      dates: [...claim.dates, TODAY],
      due: ['', 'Aug 7', 'Jul 22', 'Aug 5', ''][next],
    });
    // Follow the case when a stage filter would hide it.
    if (stage !== null && next < RECOVERED) setStage(next);
  };
  const attach = (claim: Claim, name: string) =>
    change(claim.id, \`\${name} attached\`, {
      docs: claim.docs.map(doc => (doc.name === name ? {...doc, isAttached: true} : doc)),
    });
  const pickStage = (next: number) => {
    if (next === RECOVERED) {
      setStage(null);
      setView(view === 'recovered' ? 'open' : 'recovered');
      return;
    }
    setView('open');
    setStage(stage === next ? null : next);
  };
  const reset = () => {
    setQuery('');
    setReason('all');
    setStage(null);
    setView('open');
  };

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--cr-brand)" />
                <path d="M20.5 14a6.5 6.5 0 1 1-2.2-4.9" fill="none" stroke="var(--cr-on-brand)" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M18.9 5.6v4h-4" fill="none" stroke="var(--cr-on-brand)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  {isCompact ? 'Recovery' : 'Claims recovery'}
                </Heading>
              </div>
              <div {...stylex.props(s.search)}>
                <TextInput
                  label="Search provider or case"
                  isLabelHidden
                  placeholder={isCompact ? 'Search' : 'Provider or case'}
                  startIcon={SearchIcon}
                  value={query}
                  onChange={setQuery}
                  hasClear
                  width="100%"
                />
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.column)}>
              <div>
                <h2 {...stylex.props(s.headline)}>
                  {shortMoney(owed)} to recover, <span {...stylex.props(s.brandText)}>{shortMoney(likely)} likely</span>
                </h2>
                <p {...stylex.props(s.note)}>
                  {shortMoney(slow)} has waited more than 60 days. {shortMoney(recovered)} came back since April.
                </p>
              </div>

              <section aria-label="Funnel" {...stylex.props(s.panel)}>
                <RecoveryFunnel
                  claims={claims}
                  selected={view === 'recovered' ? RECOVERED : stage}
                  isCompact={isCompact}
                  onSelect={pickStage}
                />
              </section>

              <section aria-label="Cases" {...stylex.props(s.panel)}>
                <div {...stylex.props(s.toolbar)}>
                  <SegmentedControl
                    value={view}
                    onChange={value => {
                      setView(value as View);
                      setStage(null);
                    }}
                    label="Which cases to show"
                    size="sm">
                    <SegmentedControlItem value="open" label="Open" />
                    <SegmentedControlItem value="recovered" label="Recovered" />
                    <SegmentedControlItem value="lost" label="Written off" />
                  </SegmentedControl>
                  <div role="status" {...stylex.props(s.notice)}>
                    {notice && (
                      <>
                        {notice.text}
                        <Button
                          label="Undo"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setClaims(notice.before);
                            setNotice(null);
                          }}
                        />
                      </>
                    )}
                  </div>
                  <div {...stylex.props(s.toolbarEnd)}>
                    <Selector
                      label="Reason"
                      isLabelHidden
                      size="sm"
                      variant="ghost"
                      value={reason}
                      onChange={setReason}
                      options={[{value: 'all', label: 'All reasons'}, ...REASONS.map(item => ({value: item, label: item}))]}
                    />
                    <Selector
                      label="Sort"
                      isLabelHidden
                      size="sm"
                      variant="ghost"
                      value={sort}
                      onChange={setSort}
                      options={[
                        {value: 'amount', label: 'Largest first'},
                        {value: 'days', label: 'Oldest first'},
                      ]}
                    />
                  </div>
                </div>

                {rows.length > 0 && !isCompact && (
                  <div aria-hidden="true" {...stylex.props(s.row, s.headRow)}>
                    <span />
                    <span>Provider</span>
                    <span {...stylex.props(s.widest)}>Why</span>
                    <span>Stage</span>
                    <span {...stylex.props(s.number)}>Waiting</span>
                    <span {...stylex.props(s.number)}>Overpaid</span>
                    <span {...stylex.props(s.number)}>{view === 'open' ? 'Likely' : 'Got back'}</span>
                  </div>
                )}

                {rows.map(claim => {
                  const isOpen = claim.id === openId;
                  const isLate = viewOf(claim) === 'open' && claim.days > 90;
                  const stageLabel = claim.isWrittenOff ? 'Written off' : STAGES[claim.stage].label;
                  return (
                    <Fragment key={claim.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenId(isOpen ? null : claim.id)}
                        {...stylex.props(s.row, s.rowButton, isOpen && s.openTint)}>
                        <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                          <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                        </span>
                        <span {...stylex.props(s.clip)}>
                          <span {...stylex.props(s.provider)}>{claim.provider}</span>
                          <span {...stylex.props(s.sub)}>
                            {isCompact ? \`\${stageLabel}, \${claim.days} days\` : \`\${claim.id}, claim \${claim.claim}\`}
                          </span>
                        </span>
                        <span {...stylex.props(s.widest, s.clip)}>{claim.reason}</span>
                        <span {...stylex.props(s.wide)}>
                          <span {...stylex.props(s.pips)}>
                            {STAGES.map((item, i) => (
                              <span
                                key={item.label}
                                {...stylex.props(
                                  s.pip,
                                  i <= claim.stage && s.pipOn,
                                  i <= claim.stage && claim.isWrittenOff && s.pipLost,
                                )}
                              />
                            ))}
                          </span>
                          <span {...stylex.props(s.sub)}>{stageLabel}</span>
                        </span>
                        <span {...stylex.props(s.wide, s.number, isLate && s.late)}>{claim.days} days</span>
                        <span {...stylex.props(s.number, s.strong)}>{money(claim.cents)}</span>
                        <span {...stylex.props(s.wide, s.number, s.dim)}>{money(expected(claim))}</span>
                      </button>
                      {isOpen && (
                        <OpenCase
                          claim={claim}
                          onAdvance={() => advance(claim)}
                          onAttach={name => attach(claim, name)}
                          onWriteOff={() => change(claim.id, \`\${claim.provider} is written off\`, {isWrittenOff: true})}
                        />
                      )}
                    </Fragment>
                  );
                })}

                {rows.length === 0 && (
                  <div {...stylex.props(s.empty)}>
                    <EmptyState
                      title="No cases match"
                      description="Try another provider, reason, or stage."
                      actions={<Button label="Show all open cases" onClick={reset} />}
                    />
                  </div>
                )}
              </section>
            </div>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};