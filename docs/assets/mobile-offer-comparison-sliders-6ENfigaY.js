var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Paritas, Offer Comparison: two job offers, and the share growth at which one
 * overtakes the other.
 *
 * Frame: header (mark, start over) | period | who is ahead and by how much | the
 * crossover chart, which is also the growth slider | where the money comes from |
 * bonus and cost of living | what to ask for | a sheet per offer.
 *
 * One pay function feeds everything. Dragging across the chart changes the growth,
 * and both totals, the headline, the bars and the ask follow. Applying the ask
 * raises the salary in that offer, which lands the two on a tie.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens, plus one hue per company. A hue always sits by its name.
 *
 * Fixture policy: fixed offers in whole dollars. No clock, no network.
 */

import {useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {MinusIcon, PencilIcon, PlusIcon, RotateCcwIcon} from 'lucide-react';

// ============= DATA =============

type Side = 'halyard' | 'cinderbloom';
type Period = 'first' | 'typical' | 'four';
type Line = 'salary' | 'bonus' | 'grant' | 'signing';
type Offer = Record<Line, number>;

const COMPANY: Record<Side, {name: string; role: string; place: string}> = {
  halyard: {name: 'Halyard', role: 'Senior engineer', place: 'Seattle, in the office'},
  cinderbloom: {name: 'Cinderbloom', role: 'Founding engineer', place: 'Boise, remote'},
};

const SIDES: Side[] = ['halyard', 'cinderbloom'];

const OFFERED: Record<Side, Offer> = {
  halyard: {salary: 215000, bonus: 26000, grant: 80000, signing: 10000},
  cinderbloom: {salary: 160000, bonus: 20000, grant: 280000, signing: 25000},
};

const LINES: {id: Line; name: string; step: number; note: string}[] = [
  {id: 'salary', name: 'Salary', step: 5000, note: 'a year'},
  {id: 'bonus', name: 'Bonus', step: 1000, note: 'a year, if paid in full'},
  {id: 'grant', name: 'Shares', step: 10000, note: 'over four years'},
  {id: 'signing', name: 'Signing bonus', step: 5000, note: 'once'},
];

const PERIODS: {id: Period; label: string; phrase: string; years: number}[] = [
  {id: 'first', label: 'First year', phrase: 'in the first year', years: 1},
  {id: 'typical', label: 'Typical year', phrase: 'a year', years: 1},
  {id: 'four', label: 'Four years', phrase: 'over four years', years: 4},
];

/** What Seattle pay is worth in Boise. */
const SEATTLE = 0.92;
const LOW = -50;
const HIGH = 100;

function dollars(value: number): string {
  return \`$\${Math.round(value).toLocaleString('en-US')}\`;
}

function thousands(value: number): string {
  return \`$\${(Math.round(value / 100) / 10).toLocaleString('en-US')}k\`;
}

function signed(value: number): string {
  return \`\${value > 0 ? '+' : value < 0 ? '−' : ''}\${Math.abs(value)}%\`;
}

interface Terms {
  period: Period;
  growth: number;
  bonusPaid: number;
  isLocal: boolean;
}

/** Dollars from each part of an offer under the same assumptions. */
function pay(side: Side, offer: Offer, terms: Terms): Offer {
  const years = terms.period === 'four' ? 4 : 1;
  const worth = terms.isLocal && side === 'halyard' ? SEATTLE : 1;
  return {
    salary: offer.salary * years * worth,
    bonus: offer.bonus * (terms.bonusPaid / 100) * years * worth,
    grant: (offer.grant / 4) * (1 + terms.growth / 100) * years * worth,
    signing: terms.period === 'typical' ? 0 : offer.signing * worth,
  };
}

function sum(parts: Offer): number {
  return parts.salary + parts.bonus + parts.grant + parts.signing;
}

// ============= CROSSOVER CHART =============

const W = 350;
const H = 218;
const TOP = 48;
const BOTTOM = 176;

function chartX(growth: number): number {
  return 14 + ((growth - LOW) / (HIGH - LOW)) * (W - 28);
}

function CrossoverChart({
  ends,
  growth,
  even,
  onGrowth,
}: {
  /** Totals at the lowest and highest growth, per company. */
  ends: Record<Side, [number, number]>;
  growth: number;
  even: number | null;
  onGrowth: (growth: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const all = [...ends.halyard, ...ends.cinderbloom];
  const min = Math.min(...all);
  const span = Math.max(1, Math.max(...all) - min);
  const y = (value: number) => BOTTOM - ((value - min) / span) * (BOTTOM - TOP);
  const share = (growth - LOW) / (HIGH - LOW);
  const at = (side: Side) => ends[side][0] + (ends[side][1] - ends[side][0]) * share;
  const x = chartX(growth);
  const values = {halyard: at('halyard'), cinderbloom: at('cinderbloom')};
  const upper: Side = values.halyard >= values.cinderbloom ? 'halyard' : 'cinderbloom';
  const isEvenShown = even !== null && even > LOW + 4 && even < HIGH - 4;
  const evenShare = isEvenShown ? (even - LOW) / (HIGH - LOW) : 0;
  const evenY = y(ends.halyard[0] + (ends.halyard[1] - ends.halyard[0]) * evenShare);
  const evenX = isEvenShown ? chartX(even) : 0;

  const move = (event: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    const inside = ((event.clientX - rect.left) / rect.width) * W;
    const raw = LOW + ((inside - 14) / (W - 28)) * (HIGH - LOW);
    onGrowth(Math.round(Math.min(HIGH, Math.max(LOW, raw))));
  };
  const path = (side: Side) =>
    \`M\${chartX(LOW)} \${y(ends[side][0])}L\${chartX(HIGH)} \${y(ends[side][1])}\`;
  const leftUpper: Side = ends.halyard[0] >= ends.cinderbloom[0] ? 'halyard' : 'cinderbloom';
  const rightUpper: Side = ends.halyard[1] >= ends.cinderbloom[1] ? 'halyard' : 'cinderbloom';
  const wedge = (from: number, a: number, b: number, color: Side) => (
    <path
      d={\`M\${from} \${a}L\${from} \${b}L\${evenX} \${evenY}Z\`}
      fill={\`var(--\${color})\`}
      opacity="0.13"
    />
  );

  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Share growth at both companies"
      aria-valuemin={LOW}
      aria-valuemax={HIGH}
      aria-valuenow={growth}
      aria-valuetext={\`\${signed(growth)}: Halyard \${dollars(values.halyard)}, Cinderbloom \${dollars(values.cinderbloom)}\`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => event.buttons > 0 && move(event)}
      onKeyDown={event => {
        const by = event.key === 'PageUp' || event.key === 'PageDown' ? 10 : 1;
        const up = ['ArrowRight', 'ArrowUp', 'PageUp'].includes(event.key);
        const down = ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(event.key);
        if (!up && !down) return;
        event.preventDefault();
        onGrowth(Math.min(HIGH, Math.max(LOW, growth + (up ? by : -by))));
      }}
      {...stylex.props(s.chart)}>
      <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden="true" {...stylex.props(s.chartArt)}>
        {isEvenShown && (
          <>
            {wedge(chartX(LOW), y(ends.halyard[0]), y(ends.cinderbloom[0]), leftUpper)}
            {wedge(chartX(HIGH), y(ends.halyard[1]), y(ends.cinderbloom[1]), rightUpper)}
          </>
        )}
        {!isEvenShown && (
          <path
            d={\`M\${chartX(LOW)} \${y(ends.halyard[0])}L\${chartX(HIGH)} \${y(ends.halyard[1])}L\${chartX(HIGH)} \${y(ends.cinderbloom[1])}L\${chartX(LOW)} \${y(ends.cinderbloom[0])}Z\`}
            fill={\`var(--\${rightUpper})\`}
            opacity="0.13"
          />
        )}
        {SIDES.map(side => (
          <path
            key={side}
            d={path(side)}
            stroke={\`var(--\${side})\`}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ))}
        {isEvenShown && (
          <g>
            <path
              d={\`M\${evenX} \${evenY + 8}V\${BOTTOM + 12}\`}
              stroke="var(--color-text-secondary)"
              strokeWidth="1.5"
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            <circle
              cx={evenX}
              cy={evenY}
              r="5"
              fill="var(--canvas)"
              stroke="var(--color-text-primary)"
              strokeWidth="2.5"
            />
          </g>
        )}
        <path
          d={\`M\${chartX(LOW)} \${BOTTOM + 24}H\${chartX(HIGH)}\`}
          stroke="var(--color-track)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={\`M\${x} 26V\${BOTTOM + 24}\`}
          stroke="var(--color-text-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {isEvenShown && (
          <circle cx={evenX} cy={BOTTOM + 24} r="3" fill="var(--color-text-secondary)" />
        )}
        {SIDES.map(side => (
          <circle
            key={side}
            cx={x}
            cy={y(values[side])}
            r="7"
            fill={\`var(--\${side})\`}
            stroke="var(--canvas)"
            strokeWidth="3"
          />
        ))}
        <circle cx={x} cy={BOTTOM + 24} r="14" fill="var(--color-text-primary)" />
        <path
          d={\`M\${x - 4} \${BOTTOM + 19}v10M\${x} \${BOTTOM + 19}v10M\${x + 4} \${BOTTOM + 19}v10\`}
          stroke="var(--canvas)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span
        {...stylex.props(s.growthPill)}
        style={{left: \`clamp(46px, \${(x / W) * 100}%, calc(100% - 46px))\`}}>
        {signed(growth)}
      </span>
      {SIDES.map(side => {
        const isOver = side === upper;
        // The upper reading sits before the handle and the lower one after it, which
        // is where rising lines leave room. Near an edge they swap.
        const isFlipped = isOver ? x > 74 : x > W - 84;
        return (
          <span
            key={side}
            {...stylex.props(s.reading)}
            style={{
              color: \`var(--\${side}-text)\`,
              left: \`\${(x / W) * 100}%\`,
              top: \`\${((y(values[side]) + (isOver ? -19 : 20)) / H) * 100}%\`,
              transform: \`translate(\${isFlipped ? 'calc(-100% - 8px)' : '8px'}, -50%)\`,
            }}>
            {thousands(values[side])}
          </span>
        );
      })}
    </div>
  );
}

// ============= WHERE IT COMES FROM =============

function PartRow({
  name,
  left,
  right,
  max,
}: {
  name: string;
  left: number;
  right: number;
  max: number;
}) {
  return (
    <li {...stylex.props(s.part)}>
      <span {...stylex.props(s.partName)}>{name}</span>
      <span {...stylex.props(s.partValue)}>{dollars(left)}</span>
      <span {...stylex.props(s.bars)}>
        <span {...stylex.props(s.half, s.halfStart)}>
          <span
            {...stylex.props(s.fill, s.fillStart)}
            style={{width: \`\${(left / max) * 100}%\`, backgroundColor: 'var(--halyard)'}}
          />
        </span>
        <span {...stylex.props(s.half)}>
          <span
            {...stylex.props(s.fill, s.fillEnd)}
            style={{width: \`\${(right / max) * 100}%\`, backgroundColor: 'var(--cinderbloom)'}}
          />
        </span>
      </span>
      <span {...stylex.props(s.partValue, s.partEnd)}>{dollars(right)}</span>
    </li>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #14161B)',
  '--color-background-body': 'light-dark(#E9ECF1, #0A0B0E)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1E2128)',
  '--color-accent': 'light-dark(#232B3D, #DDE3F0)',
  '--color-text-accent': 'light-dark(#232B3D, #DDE3F0)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14161B)',
  '--halyard': 'light-dark(#0D7F86, #3FBFC4)',
  '--halyard-text': 'light-dark(#0A6A70, #6ED6DA)',
  '--cinderbloom': 'light-dark(#E2592B, #FF8A5C)',
  '--cinderbloom-text': 'light-dark(#B23D14, #FFA37E)',
  '--track': 'light-dark(#E9ECF1, #08090B)',
  '--ask': 'light-dark(#F1F3F7, #20242D)',
} as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  bar: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '10px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'env(safe-area-inset-top)',
  },
  scroll: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  row: {display: 'flex', alignItems: 'center', gap: '12px'},
  brand: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  block: {display: 'block'},
  tabular: {fontVariantNumeric: 'tabular-nums'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  segments: {width: '100%', height: '44px', backgroundColor: 'var(--track)'},
  headline: {marginBlockStart: '22px', minHeight: '68px'},
  chart: {
    position: 'relative',
    marginInline: '-4px',
    marginBlockStart: '8px',
    borderRadius: '18px',
    cursor: 'ew-resize',
    touchAction: 'pan-y',
    userSelect: 'none',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  chartArt: {display: 'block', width: '100%'},
  growthPill: {
    position: 'absolute',
    top: 0,
    transform: 'translateX(-50%)',
    paddingInline: '12px',
    height: '30px',
    display: 'flex',
    alignItems: 'center',
    borderRadius: '15px',
    backgroundColor: 'var(--color-text-primary)',
    color: 'var(--canvas)',
    fontSize: '15px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  reading: {
    position: 'absolute',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    paddingInline: '4px',
    borderRadius: '6px',
    backgroundColor: 'color-mix(in srgb, var(--canvas) 82%, transparent)',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  axis: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    marginBlockStart: '2px',
  },
  sides: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    marginBlockStart: '24px',
  },
  side: {
    position: 'relative',
    display: 'block',
    minHeight: '76px',
    paddingBlock: '12px',
    paddingInline: '14px',
    borderRadius: '18px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    transitionProperty: 'border-color',
    transitionDuration: '200ms',
  },
  sideTotal: {
    display: 'block',
    fontSize: '22px',
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  pencil: {position: 'absolute', insetBlockEnd: '18px', insetInlineEnd: '14px', display: 'flex'},
  parts: {margin: 0, marginBlockStart: '8px', padding: 0, listStyleType: 'none'},
  part: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    rowGap: '6px',
    paddingBlock: '10px',
  },
  partName: {
    gridColumn: 2,
    gridRow: 1,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  partValue: {
    gridColumn: 1,
    gridRow: 1,
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  partEnd: {gridColumn: 3, textAlign: 'end'},
  bars: {gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px'},
  half: {display: 'flex', height: '12px'},
  halfStart: {justifyContent: 'flex-end'},
  fill: {
    height: '100%',
    minWidth: '3px',
    transitionProperty: 'width',
    transitionDuration: {default: '180ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  fillStart: {borderStartStartRadius: '6px', borderEndStartRadius: '6px'},
  fillEnd: {borderStartEndRadius: '6px', borderEndEndRadius: '6px'},
  controls: {display: 'flex', flexDirection: 'column', gap: '22px', marginBlockStart: '24px'},
  controlTop: {display: 'flex', justifyContent: 'space-between', marginBlockEnd: '6px'},
  ask: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    marginBlockStart: '26px',
    padding: '20px',
    borderRadius: '22px',
    backgroundColor: 'var(--ask)',
  },
  setting: {
    display: 'grid',
    gridTemplateColumns: '1fr 44px 92px 44px',
    alignItems: 'center',
    minHeight: '66px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  amount: {
    textAlign: 'center',
    fontSize: '16px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
});

// ============= PAGE =============

export default function MobileOfferComparisonSliders() {
  const [offers, setOffers] = useState(OFFERED);
  const [period, setPeriod] = useState<Period>('typical');
  const [growth, setGrowth] = useState(12);
  const [bonusPaid, setBonusPaid] = useState(100);
  const [isLocal, setIsLocal] = useState(false);
  const [sheet, setSheet] = useState<Side | null>(null);
  const [shownSide, setShownSide] = useState<Side>('halyard');

  const terms: Terms = {period, growth, bonusPaid, isLocal};
  const parts = {
    halyard: pay('halyard', offers.halyard, terms),
    cinderbloom: pay('cinderbloom', offers.cinderbloom, terms),
  };
  const totals = {halyard: sum(parts.halyard), cinderbloom: sum(parts.cinderbloom)};
  const gap = Math.round(totals.halyard - totals.cinderbloom);
  const isTie = Math.abs(gap) < 50;
  const leader: Side = gap >= 0 ? 'halyard' : 'cinderbloom';
  const behind: Side = gap >= 0 ? 'cinderbloom' : 'halyard';
  const {phrase, years} = PERIODS.find(each => each.id === period)!;

  const endsOf = (side: Side): [number, number] => [
    sum(pay(side, offers[side], {...terms, growth: LOW})),
    sum(pay(side, offers[side], {...terms, growth: HIGH})),
  ];
  const ends = {halyard: endsOf('halyard'), cinderbloom: endsOf('cinderbloom')};
  const start = ends.halyard[0] - ends.cinderbloom[0];
  const close = ends.halyard[1] - ends.cinderbloom[1];
  const even = start === close ? null : LOW + (start / (start - close)) * (HIGH - LOW);
  const isEvenInside = even !== null && even >= LOW && even <= HIGH;

  // A raise that closes the gap, rounded up to the next $500 people would ask for.
  const worth = isLocal && behind === 'halyard' ? SEATTLE : 1;
  const raise = Math.ceil(Math.abs(gap) / years / worth / 500) * 500;
  const assumed =
    growth === 0
      ? 'If share prices stay flat.'
      : \`If share prices \${growth > 0 ? 'grow' : 'fall'} \${Math.abs(growth)}%.\`;
  const isChanged =
    JSON.stringify(offers) !== JSON.stringify(OFFERED) ||
    growth !== 12 ||
    bonusPaid !== 100 ||
    isLocal;
  const shownLines = LINES.filter(({id}) => id !== 'signing' || period !== 'typical');
  const longest = Math.max(
    ...shownLines.flatMap(({id}) => [parts.halyard[id], parts.cinderbloom[id]]),
  );

  const change = (side: Side, line: Line, by: number) =>
    setOffers(now => ({
      ...now,
      [side]: {...now[side], [line]: Math.max(0, now[side][line] + by)},
    }));
  const reset = () => {
    setOffers(OFFERED);
    setGrowth(12);
    setBonusPaid(100);
    setIsLocal(false);
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <header {...stylex.props(shell.bar)}>
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
            <path
              d="M4 9.5L26 4.5"
              stroke="var(--cinderbloom)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M4 25.5L26 20.5"
              stroke="var(--halyard)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <p {...stylex.props(shell.brand, shell.grow)}>Paritas</p>
          <IconButton
            label="Start over"
            variant="ghost"
            isDisabled={!isChanged}
            icon={<Icon icon={RotateCcwIcon} size="md" />}
            onClick={reset}
            xstyle={shell.round}
          />
        </header>

        <main {...stylex.props(shell.scroll)}>
          <SegmentedControl
            label="Compare"
            value={period}
            onChange={value => setPeriod(value as Period)}
            layout="fill"
            size="lg"
            xstyle={s.segments}>
            {PERIODS.map(each => (
              <SegmentedControlItem key={each.id} value={each.id} label={each.label} />
            ))}
          </SegmentedControl>

          <div {...stylex.props(s.headline)} aria-live="polite">
            <Heading level={1} xstyle={shell.h1}>
              {isTie ? (
                \`The two offers pay the same\${period === 'typical' ? '' : \` \${phrase}\`}\`
              ) : (
                <>
                  <span style={{color: \`var(--\${leader}-text)\`}}>{COMPANY[leader].name}</span>
                  {\` pays \${dollars(Math.abs(gap))} more \${phrase}\`}
                </>
              )}
            </Heading>
          </div>

          <CrossoverChart ends={ends} growth={growth} even={even} onGrowth={setGrowth} />
          <div {...stylex.props(s.axis)}>
            <p {...stylex.props(shell.note)}>
              {isEvenInside
                ? \`\${assumed} The two are even at \${signed(Math.round(even))}.\`
                : \`\${assumed} \${COMPANY[leader].name} stays ahead either way.\`}
            </p>
          </div>

          <div {...stylex.props(s.sides)}>
            {SIDES.map(side => (
              <button
                key={side}
                type="button"
                aria-haspopup="dialog"
                aria-label={\`Change the \${COMPANY[side].name} offer, now \${dollars(totals[side])}\`}
                onClick={() => {
                  setShownSide(side);
                  setSheet(side);
                }}
                {...stylex.props(shell.tap, s.side)}
                style={!isTie && side === leader ? {borderColor: \`var(--\${side})\`} : undefined}>
                <span {...stylex.props(shell.strong)} style={{color: \`var(--\${side}-text)\`}}>
                  {COMPANY[side].name}
                </span>
                <span {...stylex.props(s.sideTotal)}>{dollars(totals[side])}</span>
                <span {...stylex.props(s.pencil)}>
                  <Icon icon={PencilIcon} size="sm" color="secondary" />
                </span>
              </button>
            ))}
          </div>

          <ul aria-label="Where the money comes from" {...stylex.props(s.parts)}>
            {shownLines.map(({id, name}) => (
              <PartRow
                key={id}
                name={name}
                left={parts.halyard[id]}
                right={parts.cinderbloom[id]}
                max={longest}
              />
            ))}
          </ul>

          {!isTie && (
            <section {...stylex.props(s.ask)}>
              <div>
                <Heading level={2} xstyle={shell.h2}>
                  Ask {COMPANY[behind].name} for {dollars(raise)} more
                </Heading>
                <p {...stylex.props(shell.note)}>
                  A {dollars(offers[behind].salary + raise)} salary would match{' '}
                  {COMPANY[leader].name}
                  {period === 'typical' ? '' : \` \${phrase}\`}.
                </p>
              </div>
              <Button
                label="Try that salary"
                variant="primary"
                width="100%"
                xstyle={shell.cta}
                onClick={() => change(behind, 'salary', raise)}
              />
            </section>
          )}

          <div {...stylex.props(s.controls)}>
            <div>
              <div {...stylex.props(s.controlTop)}>
                <span {...stylex.props(shell.strong)}>Bonus paid out</span>
                <span {...stylex.props(shell.strong, shell.tabular)}>{bonusPaid}%</span>
              </div>
              <Slider
                label="Bonus paid out"
                isLabelHidden
                min={0}
                max={150}
                step={5}
                value={bonusPaid}
                onChange={setBonusPaid}
                valueDisplay="none"
                formatValue={value => \`\${value}%\`}
              />
            </div>
            <div {...stylex.props(shell.row)}>
              <div {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong)}>Count the cost of living</span>
                <p {...stylex.props(shell.note)}>
                  A dollar in Seattle buys about 92¢ of what it does in Boise.
                </p>
              </div>
              <Switch
                label="Count the cost of living"
                isLabelHidden
                value={isLocal}
                onChange={setIsLocal}
              />
            </div>
          </div>
        </main>
      </div>

      <BottomSheet
        isOpen={sheet !== null}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label={\`\${COMPANY[shownSide].name} offer\`}
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              {COMPANY[shownSide].name} offer
            </Heading>
            <p {...stylex.props(shell.note)}>
              {COMPANY[shownSide].role}, {COMPANY[shownSide].place}
            </p>
            <div style={{marginTop: 8}}>
              {LINES.map(({id, name, step, note}) => {
                const value = offers[shownSide][id];
                const offered = OFFERED[shownSide][id];
                return (
                  <div key={id} {...stylex.props(s.setting)}>
                    <span>
                      <span {...stylex.props(shell.strong, shell.block)}>{name}</span>
                      <span {...stylex.props(shell.note, shell.block)}>
                        {value === offered ? note : \`They offered \${dollars(offered)}\`}
                      </span>
                    </span>
                    <IconButton
                      label={\`Less, \${name.toLowerCase()}\`}
                      variant="ghost"
                      isDisabled={value === 0}
                      icon={<Icon icon={MinusIcon} size="md" />}
                      onClick={() => change(shownSide, id, -step)}
                      xstyle={shell.round}
                    />
                    <span aria-live="polite" {...stylex.props(s.amount)}>
                      {dollars(value)}
                    </span>
                    <IconButton
                      label={\`More, \${name.toLowerCase()}\`}
                      variant="ghost"
                      icon={<Icon icon={PlusIcon} size="md" />}
                      onClick={() => change(shownSide, id, step)}
                      xstyle={shell.round}
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <Button
            label="Done"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => setSheet(null)}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};