var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pay Stub: every dollar between gross pay and the bank, drawn as steps down.
 *
 * Frame: LayoutHeader 56 (mark, hide amounts, download) | LayoutContent (this
 * year's paychecks as a strip you can click, then one torn-edge stub) |
 * LayoutPanel end 352 (year so far, Social Security cap, a planner for the
 * next paycheck).
 *
 * The statement table is also the chart. Each row's bar starts where the last
 * one ended, so pay falls from gross to take-home down the page. Every check
 * since January comes from one pay function, and the year is their sum.
 *
 * Responsive contract:
 * - >=1120px: stub with the year panel.
 * - <1120px: the year panel follows the stub in the same scroll.
 * - <680px: each bar drops under its label and only one amount column shows.
 *
 * Fixture policy: thirteen fixed 2026 paychecks, no clocks, no network.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {useToast} from '@astryxdesign/core/Toast';
import {ChevronDownIcon, DownloadIcon, EyeIcon, EyeOffIcon} from 'lucide-react';

// ============= PAY =============

type Kind = 'pay' | 'before' | 'tax' | 'after';

interface Line {
  id: string;
  kind: Kind;
  name: string;
  why: string;
}

const LINES: Line[] = [
  {id: 'salary', kind: 'pay', name: 'Salary', why: 'Half of one month of your $187,200 salary.'},
  {id: 'bonus', kind: 'pay', name: 'Bonus', why: 'A spot bonus from Marcus Webb for the battery fix. Bonuses are taxed at flat rates, so more is held back.'},
  {id: 'k401', kind: 'before', name: '401(k)', why: 'You save this share of every check. It lowers your income tax now.'},
  {id: 'medical', kind: 'before', name: 'Medical and dental', why: 'Your part of the Meridian PPO. Kestrel pays the other $418.'},
  {id: 'hsa', kind: 'before', name: 'HSA', why: 'Goes into your health savings account. It never gets taxed.'},
  {id: 'federal', kind: 'tax', name: 'Federal income tax', why: 'Based on your W-4: single, no dependents, nothing extra.'},
  {id: 'state', kind: 'tax', name: 'California income tax', why: 'Based on your DE 4: single, one allowance.'},
  {id: 'ss', kind: 'tax', name: 'Social Security', why: '6.2% of pay until you earn $184,500 in a year, then it stops.'},
  {id: 'medicare', kind: 'tax', name: 'Medicare', why: '1.45% of pay. There is no cap.'},
  {id: 'sdi', kind: 'tax', name: 'California disability', why: '1.3% of pay. It funds paid family leave and disability.'},
  {id: 'espp', kind: 'after', name: 'Stock purchase plan', why: '5% of salary since May. It buys Kestrel shares on October 31.'},
];

const KIND: Record<Kind, {name: string; color: string}> = {
  pay: {name: 'What you earned', color: 'var(--ps-pay)'},
  before: {name: 'Before tax', color: 'var(--ps-save)'},
  tax: {name: 'Taxes', color: 'var(--ps-tax)'},
  after: {name: 'After tax', color: 'var(--ps-save)'},
};
const KINDS: Kind[] = ['pay', 'before', 'tax', 'after'];

interface Check {
  date: string;
  short: string;
  month: string;
  salary: number;
  bonus: number;
  espp: boolean;
}

const RAW: [date: string, salary: number, bonus: number, espp: boolean][] = [
  ['January 15', 7200, 0, false], ['January 30', 7200, 0, false], ['February 13', 7200, 0, false], ['February 27', 7200, 0, false],
  ['March 13', 7200, 0, false], ['March 31', 7200, 4000, false], ['April 15', 7800, 0, false], ['April 30', 7800, 0, false],
  ['May 15', 7800, 0, true], ['May 29', 7800, 0, true], ['June 15', 7800, 0, true], ['June 30', 7800, 0, true], ['July 15', 7800, 1200, true],
];
const CHECKS: Check[] = RAW.map(([date, salary, bonus, espp]) => ({date, short: date.slice(0, 3), month: date.split(' ')[0], salary, bonus, espp}));

const SS_CAP = 184500;

type Amounts = Record<string, number>;

const cents = (n: number) => Math.round(n * 100) / 100;

function payCheck(c: Pick<Check, 'salary' | 'bonus' | 'espp'>, save = 8, extra = 0): Amounts {
  const gross = c.salary + c.bonus;
  const k401 = cents((gross * save) / 100);
  const medical = 112;
  const hsa = 150;
  const wages = gross - medical - hsa;
  const regular = c.salary - medical - hsa - (c.salary * save) / 100;
  const bonusTaxed = c.bonus * (1 - save / 100);
  return {
    salary: c.salary,
    bonus: c.bonus,
    k401,
    medical,
    hsa,
    federal: cents(regular * 0.174 + bonusTaxed * 0.22 + extra),
    state: cents(regular * 0.063 + bonusTaxed * 0.1023),
    ss: cents(wages * 0.062),
    medicare: cents(wages * 0.0145),
    sdi: cents(gross * 0.013),
    espp: c.espp ? cents(c.salary * 0.05) : 0,
  };
}

const PAID = CHECKS.map(c => payCheck(c));

function sumThrough(index: number): Amounts {
  const sum: Amounts = {};
  for (const line of LINES) sum[line.id] = PAID.slice(0, index + 1).reduce((a, p) => a + p[line.id], 0);
  return sum;
}

const sumKind = (a: Amounts, kind: Kind) => LINES.filter(l => l.kind === kind).reduce((s2, l) => s2 + a[l.id], 0);
const grossOf = (a: Amounts) => sumKind(a, 'pay');
const netOf = (a: Amounts) => grossOf(a) - sumKind(a, 'before') - sumKind(a, 'tax') - sumKind(a, 'after');
const usd = (n: number, digits = 2) => n.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits});

// ============= STYLES =============

const NARROW = '@media (max-width: 679px)';
const HOVER = '@media (hover: hover)';
const CALM = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  head: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 56, paddingInline: {default: 24, [NARROW]: 16}},
  mark: {width: 28, height: 28, flexShrink: 0, marginInlineEnd: 4},
  brand: {fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap'},
  gap: {flex: 1},
  quiet: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  end: {textAlign: 'end'},
  hidden: {filter: 'blur(9px)', userSelect: 'none'},

  page: {boxSizing: 'border-box', maxWidth: 924, marginInline: 'auto', paddingInline: {default: 32, [NARROW]: 12}, paddingBlock: {default: '20px 48px', [NARROW]: '12px 32px'}, display: 'flex', flexDirection: 'column', gap: 20},

  // ---- past checks ----
  strip: {display: 'grid', gridTemplateColumns: 'repeat(13, minmax(0, 1fr))', gap: {default: 8, [NARROW]: 4}, margin: 0, padding: 0, listStyle: 'none'},
  tick: {display: 'flex', flexDirection: 'column', width: '100%', gap: 6, padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 13, lineHeight: '16px', color: 'var(--color-text-secondary)', cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: 2},
  tickOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  tickWell: {display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: 52},
  tickRest: {display: 'block', borderRadius: '4px 4px 0 0', backgroundColor: 'var(--ps-track)'},
  tickNet: {display: 'block', borderRadius: '0 0 4px 4px', backgroundColor: {default: 'var(--ps-soft)', [HOVER]: {default: 'var(--ps-soft)', ':hover': 'var(--color-accent)'}}, transition: {default: 'background-color .15s', [CALM]: 'none'}},
  tickNetOn: {backgroundColor: 'var(--color-accent)'},
  tickName: {textAlign: 'center', minHeight: 16, whiteSpace: 'nowrap'},

  // ---- the stub ----
  stubWrap: {filter: 'drop-shadow(0 0 1px var(--ps-edge)) drop-shadow(0 8px 20px rgba(20, 20, 40, .08))'},
  stub: {
    backgroundColor: 'var(--color-background-surface)',
    borderRadius: '14px 14px 0 0',
    paddingInline: {default: 32, [NARROW]: 16},
    paddingBlockStart: {default: 28, [NARROW]: 20},
    paddingBlockEnd: 34,
    maskImage: 'conic-gradient(from -45deg at bottom, transparent, black 1deg 89deg, transparent 90deg)',
    maskSize: '14px 100%',
    maskPosition: '50% 0',
    maskRepeat: 'repeat-x',
  },
  hero: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 24, rowGap: 14},
  h1: {margin: 0, fontSize: 15, lineHeight: '22px', fontWeight: 500, color: 'var(--color-text-secondary)'},
  net: {fontFamily: 'var(--font-family-heading)', fontSize: {default: 58, [NARROW]: 46}, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', transition: {default: 'filter .2s', [CALM]: 'none'}},
  banks: {display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, lineHeight: '20px', minWidth: {default: 236, [NARROW]: '100%'}},
  bank: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto', gap: 10, alignItems: 'center', fontVariantNumeric: 'tabular-nums'},
  dot: {width: 10, height: 10, borderRadius: 3},
  controls: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBlockStart: 26, paddingBlockEnd: 8},

  columns: {display: {default: 'grid', [NARROW]: 'none'}, gridTemplateColumns: '104px 116px', columnGap: 16, textAlign: 'end', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', alignSelf: 'flex-end'},

  // ---- waterfall table ----
  kind: {display: 'grid', gridTemplateColumns: {default: '208px minmax(0, 1fr) 104px 116px', [NARROW]: 'minmax(0, 1fr) auto'}, columnGap: 16, alignItems: 'baseline', paddingBlock: '16px 4px', fontSize: 14, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '208px minmax(0, 1fr) 104px 116px', [NARROW]: 'minmax(0, 1fr) auto'},
    columnGap: 16,
    alignItems: 'center',
    width: 'calc(100% + 16px)',
    marginInline: -8,
    paddingInline: 8,
    minHeight: {default: 34, [NARROW]: 48},
    paddingBlock: {default: 0, [NARROW]: 5},
    border: 'none',
    borderRadius: 8,
    font: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    color: 'inherit',
    textAlign: 'start',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    backgroundColor: {default: 'transparent', [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -1,
  },
  rowName: {display: 'flex', alignItems: 'center', gap: 5},
  chev: {display: 'grid', color: 'var(--color-text-secondary)', transition: {default: 'transform .2s', [CALM]: 'none'}},
  chevOpen: {transform: 'rotate(180deg)'},
  lane: {position: 'relative', height: {default: 34, [NARROW]: 14}, gridColumn: {default: 'auto', [NARROW]: '1 / -1'}, gridRow: {default: 'auto', [NARROW]: 2}},
  bar: {position: 'absolute', insetBlock: {default: 8, [NARROW]: 2}, borderRadius: 3, minWidth: 3, transition: {default: 'left .35s cubic-bezier(.2,.7,.2,1), width .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  drop: {position: 'absolute', insetBlockStart: {default: 26, [NARROW]: 12}, height: {default: 16, [NARROW]: 0}, width: 1, backgroundColor: 'var(--ps-tail)', transition: {default: 'left .35s cubic-bezier(.2,.7,.2,1)', [CALM]: 'none'}},
  dim: {color: 'var(--color-text-secondary)'},
  wide: {display: {default: 'block', [NARROW]: 'none'}},
  why: {marginInlineStart: 0, paddingBlock: '4px 12px', maxWidth: 560, fontSize: 14, lineHeight: '21px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  sum: {display: 'grid', gridTemplateColumns: {default: '208px minmax(0, 1fr) 104px 116px', [NARROW]: 'minmax(0, 1fr) auto'}, columnGap: 16, alignItems: 'center', minHeight: 52, marginBlockStart: 12, paddingBlock: {default: 0, [NARROW]: 8}, borderBlockStartWidth: 2, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-text-primary)', fontSize: 16, lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},

  // ---- year panel ----
  panel: {display: 'flex', flexDirection: 'column', gap: 30, padding: 24},
  panelIn: {paddingInline: {default: 0, [NARROW]: 4}, paddingBlock: 12},
  block: {display: 'flex', flexDirection: 'column', gap: 10},
  h2: {margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 600},
  big: {fontFamily: 'var(--font-family-heading)', fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  ribbon: {display: 'flex', gap: 2, height: 18},
  seg: {display: 'block', borderRadius: 3, transition: {default: 'flex-grow .3s', [CALM]: 'none'}},
  key: {display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) auto 40px', columnGap: 10, alignItems: 'center', minHeight: 26, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  cap: {position: 'relative', height: 10, borderRadius: 5, backgroundColor: 'var(--ps-track)', overflow: 'hidden'},
  capFill: {display: 'block', height: '100%', borderRadius: 5, backgroundColor: 'var(--ps-tax)', transition: {default: 'width .3s', [CALM]: 'none'}},
  plan: {display: 'flex', flexDirection: 'column', gap: 14, padding: 18, borderRadius: 16, backgroundColor: 'var(--ps-tint)'},
  pair: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 14, lineHeight: '20px', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
});

const ROOT = {
  '--color-accent': 'light-dark(#5B46B8, #B5A6FF)',
  '--ps-pay': 'light-dark(#2B2838, #E4E0F4)',
  '--ps-save': 'light-dark(#D29A2A, #E3B65A)',
  '--ps-tax': 'light-dark(#7E8AA3, #8792AB)',
  '--ps-soft': 'light-dark(#B9AEE6, #5C5290)',
  '--ps-track': 'light-dark(#DDE1EA, #33333C)',
  '--ps-tail': 'light-dark(#C3C8D4, #4A4B56)',
  '--ps-tint': 'light-dark(#E9E5F9, #262139)',
  '--ps-edge': 'light-dark(rgba(30, 30, 60, .35), rgba(255, 255, 255, .22))',
  height: '100dvh',
} as CSSProperties;

// ============= PARTS =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path d="M7 8h5v4.500h4.500V17H21v4" fill="none" stroke="light-dark(#FFFFFF, #1D1540)" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function YearPanel({index, isHidden, isInline}: {index: number; isHidden: boolean; isInline: boolean}) {
  const toast = useToast();
  const [save, setSave] = useState(8);
  const [extra, setExtra] = useState(0);
  const [kept, setKept] = useState({save: 8, extra: 0});
  const year = sumThrough(index);
  const gross = grossOf(year);
  const net = netOf(year);
  const taxes = sumKind(year, 'tax');
  const saved = year.k401 + year.hsa + year.espp;
  const parts = [
    {name: 'Take-home', n: net, color: 'var(--color-accent)'},
    {name: 'Taxes', n: taxes, color: 'var(--ps-tax)'},
    {name: 'Saved', n: saved, color: 'var(--ps-save)'},
    {name: 'Medical', n: year.medical, color: 'var(--ps-tail)'},
  ];
  const counted = gross - year.medical - year.hsa;
  const next = {salary: 7800, bonus: 0, espp: true};
  const nextNet = netOf(payCheck(next, save, extra));
  const change = nextNet - netOf(payCheck(next, kept.save, kept.extra));
  const isChanged = save !== kept.save || extra !== kept.extra;
  return (
    <div {...stylex.props(s.panel, isInline && s.panelIn)}>
      <section {...stylex.props(s.block)}>
        <div>
          <h2 {...stylex.props(s.h2)}>2026 through {CHECKS[index].date}</h2>
          <div {...stylex.props(s.big, isHidden && s.hidden)}>{usd(gross, 0)}</div>
          <span {...stylex.props(s.quiet)}>earned before taxes</span>
        </div>
        <div aria-hidden {...stylex.props(s.ribbon)}>{parts.map(p => <span key={p.name} {...stylex.props(s.seg)} style={{flexGrow: p.n, backgroundColor: p.color}} />)}</div>
        <div>
          {parts.map(p => (
            <div key={p.name} {...stylex.props(s.key)}>
              <span {...stylex.props(s.dot)} style={{backgroundColor: p.color}} />
              <span>{p.name}</span>
              <span {...stylex.props(isHidden && s.hidden)}>{usd(p.n, 0)}</span>
              <span {...stylex.props(s.quiet, s.end)}>{Math.round((p.n / gross) * 100)}%</span>
            </div>
          ))}
        </div>
      </section>

      <section {...stylex.props(s.block)}>
        <h2 {...stylex.props(s.h2)}>Social Security stops at {usd(SS_CAP, 0)}</h2>
        <div {...stylex.props(s.cap)}><span {...stylex.props(s.capFill)} style={{width: \`\${(counted / SS_CAP) * 100}%\`}} /></div>
        <span {...stylex.props(s.quiet, s.num)}>You are {Math.round((counted / SS_CAP) * 100)}% of the way. At this pay you won’t reach it in 2026.</span>
      </section>

      <section {...stylex.props(s.plan)}>
        <div>
          <h2 {...stylex.props(s.h2)}>Plan your July 31 check</h2>
          <div aria-live="polite" {...stylex.props(s.big, isHidden && s.hidden)}>{usd(nextNet, 0)}</div>
          <span {...stylex.props(s.quiet, s.num)}>{Math.abs(change) < 0.5 ? 'Same settings as now' : \`\${usd(Math.abs(change), 0)} \${change > 0 ? 'more' : 'less'} than with your settings now\`}</span>
        </div>
        <div>
          <div {...stylex.props(s.pair)}><span>401(k)</span><span {...stylex.props(s.strong)}>{save}%</span></div>
          <Slider label="401(k) share" isLabelHidden min={0} max={20} step={1} value={save} valueDisplay="none" formatValue={v => \`\${v}%\`} onChange={(v: number) => setSave(v)} />
        </div>
        <div>
          <div {...stylex.props(s.pair)}><span>Extra federal tax</span><span {...stylex.props(s.strong)}>{usd(extra, 0)}</span></div>
          <Slider label="Extra federal tax" isLabelHidden min={0} max={500} step={25} value={extra} valueDisplay="none" formatValue={v => usd(v, 0)} onChange={(v: number) => setExtra(v)} />
        </div>
        <Button
          label="Use this from July 31"
          variant="primary"
          width="100%"
          isDisabled={!isChanged}
          onClick={() => {
            setKept({save, extra});
            toast({body: \`Saved. Your July 31 check will be about \${usd(nextNet, 0)}.\`});
          }}
        />
      </section>
    </div>
  );
}

// ============= PAGE =============

export default function PaystubDetail() {
  const toast = useToast();
  const hasPanel = useMediaQuery('(min-width: 1120px)');
  const isSmall = useMediaQuery('(max-width: 679px)');
  const [index, setIndex] = useState(CHECKS.length - 1);
  const [span, setSpan] = useState('check');
  const [openId, setOpenId] = useState<string | null>('bonus');
  const [isHidden, setIsHidden] = useState(false);

  const check = CHECKS[index];
  const now = PAID[index];
  const before = index > 0 ? PAID[index - 1] : null;
  const year = sumThrough(index);
  const isYear = span === 'year';
  const shown = isYear ? year : now;
  const gross = grossOf(shown);
  const net = netOf(shown);
  const checkNet = netOf(now);
  const most = Math.max(...PAID.map(grossOf));
  const pct = (n: number) => (n / gross) * 100;

  // Walk the lines once: pay climbs, everything else steps down.
  let at = 0;
  const steps = LINES.map(line => {
    const n = shown[line.id];
    const from = line.kind === 'pay' ? at : at - n;
    at = line.kind === 'pay' ? at + n : from;
    return {line, n, from, edge: line.kind === 'pay' ? at : from};
  }).filter(st => year[st.line.id] > 0);
  const visible = steps.filter(st => st.n > 0 || (!isYear && st.line.id !== 'bonus' && st.line.id !== 'espp'));

  const change = (id: string) => {
    if (!before) return '';
    const diff = now[id] - before[id];
    if (Math.abs(diff) < 0.01) return \` Same as \${CHECKS[index - 1].date}.\`;
    return \` \${usd(Math.abs(diff))} \${diff > 0 ? 'more' : 'less'} than \${CHECKS[index - 1].date}.\`;
  };

  const panel = <YearPanel index={index} isHidden={isHidden} isInline={!hasPanel} />;

  return (
    <div style={ROOT}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider>
            <div {...stylex.props(s.head)}>
              <Mark />
              <span {...stylex.props(s.brand)}>Pay stubs</span>
              <span {...stylex.props(s.gap)} />
              <Button label={isHidden ? 'Show amounts' : 'Hide amounts'} variant="ghost" isIconOnly={isSmall} icon={<Icon icon={isHidden ? EyeIcon : EyeOffIcon} size="sm" />} onClick={() => setIsHidden(!isHidden)} />
              <Button label="Download" variant="secondary" isIconOnly={isSmall} icon={<Icon icon={DownloadIcon} size="sm" />} onClick={() => toast({body: \`Saved \${check.date}, 2026.pdf\`})} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <ol aria-label="Paychecks this year" {...stylex.props(s.strip)}>
                {CHECKS.map((c, i) => {
                  const g = grossOf(PAID[i]);
                  const n = netOf(PAID[i]);
                  const isOn = i === index;
                  const isFirst = i === 0 || CHECKS[i - 1].month !== c.month;
                  return (
                    <li key={c.date}>
                      <button type="button" aria-pressed={isOn} aria-label={\`\${c.date}, take-home \${isHidden ? 'hidden' : usd(n)}\`} onClick={() => setIndex(i)} {...stylex.props(s.tick, isOn && s.tickOn)}>
                        <span {...stylex.props(s.tickWell)}>
                          <span {...stylex.props(s.tickRest)} style={{height: ((g - n) / most) * 52}} />
                          <span {...stylex.props(s.tickNet, isOn && s.tickNetOn)} style={{height: (n / most) * 52}} />
                        </span>
                        <span {...stylex.props(s.tickName)}>{isFirst || (isOn && !isSmall) ? (isOn && !isSmall ? c.date.replace(c.month, c.short) : c.short) : ''}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div {...stylex.props(s.stubWrap)}>
                <article aria-label={\`Pay stub for \${check.date}\`} {...stylex.props(s.stub)}>
                  <div {...stylex.props(s.hero)}>
                    <div>
                      <h1 {...stylex.props(s.h1)}>Hana Kim, paid {check.date}, 2026</h1>
                      <div aria-live="polite" {...stylex.props(s.net, isHidden && s.hidden)}>{usd(checkNet)}</div>
                    </div>
                    <div {...stylex.props(s.banks)}>
                      <div {...stylex.props(s.bank)}><span {...stylex.props(s.dot)} style={{backgroundColor: 'var(--color-accent)'}} /><span>Chase checking 4417</span><span {...stylex.props(isHidden && s.hidden)}>{usd(checkNet - cents(checkNet * 0.2))}</span></div>
                      <div {...stylex.props(s.bank)}><span {...stylex.props(s.dot)} style={{backgroundColor: 'var(--ps-soft)'}} /><span>Ally savings 2206</span><span {...stylex.props(isHidden && s.hidden)}>{usd(cents(checkNet * 0.2))}</span></div>
                    </div>
                  </div>

                  <div {...stylex.props(s.controls)}>
                    <SegmentedControl label="Show" value={span} onChange={setSpan}>
                      <SegmentedControlItem value="check" label="This check" />
                      <SegmentedControlItem value="year" label="This year" />
                    </SegmentedControl>
                    <span aria-hidden {...stylex.props(s.columns)}><span>{check.date.replace(check.month, check.short)}</span><span>2026</span></span>
                  </div>

                  {KINDS.map(kind => {
                    const mine = visible.filter(st => st.line.kind === kind);
                    if (mine.length === 0) return null;
                    const sign = kind === 'pay' ? '' : '−';
                    return (
                      <section key={kind} aria-label={KIND[kind].name}>
                        <div {...stylex.props(s.kind)}>
                          <span>{KIND[kind].name}</span>
                          <span {...stylex.props(s.wide)} />
                          <span {...stylex.props(s.end, isYear && s.wide, isYear && s.dim, isHidden && s.hidden)}>{sign}{usd(sumKind(now, kind))}</span>
                          <span {...stylex.props(s.end, !isYear && s.wide, !isYear && s.dim, isHidden && s.hidden)}>{sign}{usd(sumKind(year, kind))}</span>
                        </div>
                        {mine.map(({line, n, from, edge}) => {
                          const isOpen = openId === line.id;
                          return (
                            <div key={line.id}>
                              <button type="button" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : line.id)} {...stylex.props(s.row)}>
                                <span {...stylex.props(s.rowName)}>{line.name}<span {...stylex.props(s.chev, isOpen && s.chevOpen)}><Icon icon={ChevronDownIcon} size="xsm" color="inherit" /></span></span>
                                <span {...stylex.props(s.lane)}>
                                  {!isOpen && <span {...stylex.props(s.drop)} style={{left: \`\${pct(edge)}%\`}} />}
                                  <span {...stylex.props(s.bar)} style={{left: \`\${pct(from)}%\`, width: \`\${pct(n)}%\`, backgroundColor: KIND[kind].color}} />
                                </span>
                                <span {...stylex.props(s.end, isYear && s.wide, isYear && s.dim, isHidden && s.hidden)}>{usd(now[line.id])}</span>
                                <span {...stylex.props(s.end, !isYear && s.wide, !isYear && s.dim, isHidden && s.hidden)}>{usd(year[line.id])}</span>
                              </button>
                              {isOpen && <div {...stylex.props(s.why)}>{line.id === 'bonus' && check.bonus === 4000 ? 'Your yearly bonus for 2025. Bonuses are taxed at flat rates, so more is held back.' : line.id === 'salary' && check.salary === 7200 ? 'Half of one month of your old $172,800 salary.' : line.why}{isHidden ? '' : change(line.id)}</div>}
                            </div>
                          );
                        })}
                      </section>
                    );
                  })}

                  <div {...stylex.props(s.sum)}>
                    <span>Take-home</span>
                    <span {...stylex.props(s.lane)}><span {...stylex.props(s.bar)} style={{left: 0, width: \`\${pct(net)}%\`, backgroundColor: 'var(--color-accent)'}} /></span>
                    <span {...stylex.props(s.end, isYear && s.wide, isYear && s.dim, isHidden && s.hidden)}>{usd(checkNet)}</span>
                    <span {...stylex.props(s.end, !isYear && s.wide, !isYear && s.dim, isHidden && s.hidden)}>{usd(netOf(year))}</span>
                  </div>
                </article>
              </div>
              {!hasPanel && panel}
            </div>
          </LayoutContent>
        }
        end={hasPanel ? <LayoutPanel width={352} padding={0} hasDivider label="Year so far">{panel}</LayoutPanel> : undefined}
      />
    </div>
  );
}
`;export{e as default};