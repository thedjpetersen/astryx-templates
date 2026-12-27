var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Pricing Plans — the public pricing page for Beacon, a product analytics tool
 * that charges for people and for events.
 *
 * Frame: LayoutHeader (mark, site links, sign in, start) | LayoutContent, one
 * scrolling page: headline, estimator bar joined to three plan cards,
 * Enterprise row, cost chart, comparison table, questions.
 *
 * One estimate (people, events, billing) drives everything. The cards show the
 * bill for that exact team, the cheapest plan that fits is marked, the chart
 * shows where Business becomes cheaper than Team, and checkout opens with the
 * same numbers. Dragging on the chart changes the events in the estimator.
 *
 * Responsive contract:
 * - >=960px: three cards side by side, table shows every plan.
 * - 641-959px: cards stack, features run in two columns.
 * - <=640px: site links move to a menu, sliders stack, and the table shows one
 *   plan at a time with a switch above it. Nothing pans sideways.
 *
 * Container policy: cards for plans because each is a thing you pick; bordered
 * panels for the estimator, chart, and table; plain rows for questions.
 *
 * Fixture policy: fixed prices in whole dollars. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon, MinusIcon} from 'lucide-react';

// ============= FIXTURES =============

type PlanId = 'starter' | 'team' | 'business';
type Billing = 'monthly' | 'yearly';

interface Plan {
  id: PlanId;
  name: string;
  audience: string;
  /** Dollars per person each month. */
  price: Record<Billing, number>;
  /** Millions of events included each month. */
  events: number;
  /** Dollars for each extra million. */
  extra: number;
  maxPeople?: number;
  action: string;
  lead: string;
  features: string[];
}

const PLANS: Plan[] = [
  {
    id: 'starter', name: 'Starter', audience: 'For a first product and a small crew.', price: {monthly: 0, yearly: 0}, events: 1, extra: 0, maxPeople: 5, action: 'Start free',
    lead: 'What you get',
    features: ['Up to 5 people', '1M events a month', 'Funnels, trends, and retention', '90 days of history', 'Community support'],
  },
  {
    id: 'team', name: 'Team', audience: 'For teams that ship every week.', price: {monthly: 24, yearly: 19}, events: 2, extra: 30, action: 'Try Team free',
    lead: 'Everything in Starter, and',
    features: ['As many people as you need', '2M events, then $30 per million', 'Session replay and cohorts', '1 year of history', 'Answers by email within a day'],
  },
  {
    id: 'business', name: 'Business', audience: 'For products with heavy traffic.', price: {monthly: 48, yearly: 38}, events: 10, extra: 18, action: 'Try Business free',
    lead: 'Everything in Team, and',
    features: ['10M events, then $18 per million', 'Send data to your warehouse', 'Single sign-on and audit log', '3 years of history', 'Answers by chat within an hour'],
  },
];
const planOf = (id: PlanId) => PLANS.find(plan => plan.id === id) ?? PLANS[0];

type Cell = string | boolean;
interface CompareGroup {
  name: string;
  rows: {label: string; cells: [Cell, Cell, Cell]}[];
}

const COMPARE: CompareGroup[] = [
  {
    name: 'Usage',
    rows: [
      {label: 'People', cells: ['5', 'No limit', 'No limit']},
      {label: 'Events each month', cells: ['1M', '2M', '10M']},
      {label: 'Each extra million', cells: [false, '$30', '$18']},
      {label: 'History', cells: ['90 days', '1 year', '3 years']},
    ],
  },
  {
    name: 'Analysis',
    rows: [
      {label: 'Funnels, trends, and retention', cells: [true, true, true]},
      {label: 'Saved dashboards', cells: ['3', 'No limit', 'No limit']},
      {label: 'Session replay', cells: [false, '5,000 a month', '25,000 a month']},
      {label: 'Behavioral cohorts', cells: [false, true, true]},
      {label: 'Experiment results', cells: [false, false, true]},
    ],
  },
  {
    name: 'Data',
    rows: [
      {label: 'Web, iOS, and Android libraries', cells: [true, true, true]},
      {label: 'Query API', cells: [false, true, true]},
      {label: 'Warehouse export', cells: [false, false, true]},
    ],
  },
  {
    name: 'Security and support',
    rows: [
      {label: 'Two-step sign-in', cells: [true, true, true]},
      {label: 'Single sign-on', cells: [false, false, true]},
      {label: 'Audit log', cells: [false, false, true]},
      {label: 'Support', cells: ['Community', 'Email, 1 day', 'Chat, 1 hour']},
    ],
  },
];

const QUESTIONS = [
  {id: 'event', q: 'What counts as an event?', a: 'Anything you send us: a page view, a tap, a purchase. Session replays and people profiles are not events and never add to the count.'},
  {id: 'over', q: 'What happens if we go over?', a: 'On Team and Business we keep collecting and add the extra millions to your next bill. On Starter we keep the data for 30 days so you can upgrade without losing any of it.'},
  {id: 'seat', q: 'Do people who only look at dashboards need a seat?', a: 'No. Anyone can open a dashboard you share. You pay for people who build reports or change settings.'},
  {id: 'switch', q: 'Can we change plans later?', a: 'Yes, any day. Moving up starts right away and we credit what is left of your current plan. Moving down starts with your next bill.'},
  {id: 'yearly', q: 'How does yearly billing work with extra events?', a: 'Seats are paid once a year at the lower price. Extra events are still counted each month and billed when you use them.'},
];

const MAX_EVENTS = 30;
const MAX_PEOPLE = 100;

// ============= MATH AND FORMAT =============

const usd = (n: number) => \`$\${String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',')}\`;

interface Estimate {
  people: number;
  events: number;
  billing: Billing;
}

const fits = (plan: Plan, {people, events}: Estimate) => plan.extra > 0 || (people <= (plan.maxPeople ?? Infinity) && events <= plan.events);
const extraOf = (plan: Plan, events: number) => Math.max(0, events - plan.events) * plan.extra;
const billOf = (plan: Plan, {people, events, billing}: Estimate) => plan.price[billing] * people + extraOf(plan, events);

function bestOf(estimate: Estimate): PlanId {
  return PLANS.filter(plan => fits(plan, estimate)).reduce((best, plan) => (billOf(plan, estimate) < billOf(best, estimate) ? plan : best)).id;
}

/** Events, in millions, where Business starts to cost less than Team. */
function crossingOf({people, billing}: Estimate): number | null {
  const team = planOf('team');
  const business = planOf('business');
  const gap = (business.price[billing] - team.price[billing]) * people;
  const flat = team.events + gap / team.extra;
  if (flat <= business.events) return flat;
  const steep = (gap + team.events * team.extra - business.events * business.extra) / (team.extra - business.extra);
  return steep <= MAX_EVENTS ? steep : null;
}

const peopleText = (n: number) => (n === 1 ? '1 person' : \`\${n} people\`);

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#C23B1B, #FF9A7B)',
  '--color-text-accent': 'light-dark(#AF3214, #FFA88C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0D02)',
  '--color-accent-muted': 'light-dark(rgba(194, 59, 27, 0.08), rgba(255, 154, 123, 0.12))',
  '--color-background-body': 'light-dark(#F7F7F6, #121211)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1C1A)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1C1A)',
  '--color-text-secondary': 'light-dark(#5E5F5B, #ABACA6)',
  '--pp-team': 'light-dark(#C23B1B, #FF9A7B)',
  '--pp-business': 'light-dark(#2C5E8F, #8FBFEE)',
  '--pp-grid': 'light-dark(#E9E9E6, #2C2C29)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 15,
    lineHeight: '22px',
  },
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 13, lineHeight: '18px'},

  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', width: '100%', maxWidth: 1072, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, fontWeight: 650, letterSpacing: '-0.01em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 4, marginInlineEnd: 'var(--spacing-3)'},

  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 88, [PHONE]: 56},
    maxWidth: 1120,
    marginInline: 'auto',
    paddingBlockStart: {default: 44, [PHONE]: 28},
    paddingBlockEnd: {default: 88, [PHONE]: 48},
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },
  headline: {
    margin: 0,
    fontSize: {default: 44, [PHONE]: 32},
    lineHeight: {default: '50px', [PHONE]: '37px'},
    fontWeight: 650,
    letterSpacing: '-0.028em',
    textWrap: 'balance',
  },
  headNote: {margin: 0, marginBlockStart: 10, fontSize: {default: 17, [PHONE]: 16}, lineHeight: '25px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  sectionTitle: {margin: 0, fontSize: {default: 26, [PHONE]: 22}, lineHeight: {default: '32px', [PHONE]: '28px'}, fontWeight: 650, letterSpacing: '-0.018em', textWrap: 'balance'},
  sectionNote: {margin: 0, marginBlockStart: 6, color: 'var(--color-text-secondary)', textWrap: 'pretty', maxWidth: 620},

  panel: {
    minWidth: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },

  // ---- estimator ----
  estimator: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr) auto', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'center',
    columnGap: 'var(--spacing-8)',
    rowGap: 'var(--spacing-4)',
    marginBlockStart: {default: 28, [PHONE]: 20},
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
  },
  dial: {minWidth: 0},
  dialHead: {display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--spacing-2)'},
  dialValue: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  billing: {gridColumn: {default: 'auto', [STACK]: '1 / -1', [PHONE]: 'auto'}},

  // ---- plan cards ----
  plans: {display: 'grid', gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, gap: 'var(--spacing-4)', marginBlockStart: 'var(--spacing-4)'},
  plan: {display: 'flex', flexDirection: 'column', padding: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-5)'}},
  planBest: {borderColor: 'var(--color-accent)', boxShadow: 'inset 0 0 0 1px var(--color-accent)'},
  planHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-2)', minHeight: 24},
  planName: {margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: 650},
  best: {
    fontSize: 13,
    lineHeight: '24px',
    fontWeight: 600,
    paddingInline: 10,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    whiteSpace: 'nowrap',
  },
  price: {display: 'flex', alignItems: 'baseline', gap: 8, marginBlockStart: 'var(--spacing-5)'},
  priceBig: {fontSize: 46, lineHeight: '48px', fontWeight: 650, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums'},
  bill: {
    minHeight: 44,
    marginBlockStart: 'var(--spacing-3)',
    marginBlockEnd: 'var(--spacing-5)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fontWeight: 600},
  features: {
    display: 'grid',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr) minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    columnGap: 'var(--spacing-5)',
    rowGap: 10,
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 10,
    padding: 0,
  },
  featureLead: {marginBlockStart: 'var(--spacing-5)', fontWeight: 600},
  feature: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr)', columnGap: 10},
  tick: {display: 'flex', alignItems: 'center', height: 22, color: 'var(--color-text-accent)'},
  tickPlain: {color: 'var(--color-text-secondary)'},
  enterprise: {
    display: 'flex',
    alignItems: {default: 'center', [PHONE]: 'flex-start'},
    flexDirection: {default: 'row', [PHONE]: 'column'},
    justifyContent: 'space-between',
    gap: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-5)'},
  },

  // ---- cost chart ----
  chartPanel: {marginBlockStart: 'var(--spacing-5)', paddingBlock: 'var(--spacing-5)', paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'}},
  chart: {position: 'relative', height: 300, touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none'},
  chartText: {fontSize: 13, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'},

  // ---- comparison ----
  tableBar: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 'var(--spacing-4)', marginBlockEnd: 'var(--spacing-5)'},
  tablePick: {width: {default: 'auto', [PHONE]: '100%'}},
  tableWrap: {overflow: 'clip'},
  table: {width: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed'},
  corner: {width: {default: '34%', [PHONE]: '56%'}},
  colHead: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    paddingBlock: 14,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    textAlign: 'start',
    fontWeight: 650,
    backgroundColor: 'var(--color-background-card)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border-emphasized)',
  },
  colPrice: {display: 'block', fontWeight: 400, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  groupHead: {paddingBlockStart: 26, paddingBlockEnd: 8, paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'}, textAlign: 'start', fontWeight: 650},
  cell: {
    height: 46,
    paddingInline: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-4)'},
    textAlign: 'start',
    fontWeight: 400,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    fontVariantNumeric: 'tabular-nums',
  },
  cellBest: {backgroundColor: 'var(--color-accent-muted)'},
  headBest: {backgroundImage: 'linear-gradient(var(--color-accent-muted), var(--color-accent-muted))'},
  cellIcon: {display: 'inline-flex', verticalAlign: 'middle'},

  // ---- questions ----
  faq: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 2fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 'var(--spacing-8)', rowGap: 'var(--spacing-4)', alignItems: 'start'},
  question: {fontSize: 16, lineHeight: '24px', fontWeight: 600, textAlign: 'start'},
  answer: {margin: 0, paddingBlockEnd: 'var(--spacing-3)', color: 'var(--color-text-secondary)', textWrap: 'pretty', maxWidth: 600},

  // ---- checkout ----
  form: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)', paddingBlockStart: 'var(--spacing-2)'},
  receipt: {margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', rowGap: 8, padding: 'var(--spacing-4)', borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-muted)', fontVariantNumeric: 'tabular-nums'},
  receiptEnd: {margin: 0, textAlign: 'end'},
  receiptTotal: {fontWeight: 650},
  formEnd: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
  done: {display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--spacing-3)', paddingBlockStart: 'var(--spacing-3)'},
  doneMark: {animationName: {default: stylex.keyframes({from: {opacity: 0, transform: 'scale(0.8)'}, to: {opacity: 1, transform: 'scale(1)'}}), [REDUCED]: 'none'}, animationDuration: '260ms', animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)'},
});

// ============= SMALL PARTS =============

/** A lamp throwing one beam. */
function BeaconMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="var(--color-accent)" />
      <path d="M12.6 12.4 24 7.4v11.2l-11.4-4z" fill="var(--color-on-accent)" opacity="0.42" />
      <circle cx="10.6" cy="13.4" r="3.6" fill="var(--color-on-accent)" />
      <path d="M8.2 19.2h4.8l1 4.3H7.2z" fill="var(--color-on-accent)" />
    </svg>
  );
}

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (node == null) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function CompareCell({value}: {value: Cell}) {
  if (typeof value === 'string') return <>{value}</>;
  return (
    <span role="img" aria-label={value ? 'Included' : 'Not included'} {...stylex.props(s.cellIcon, !value && s.quiet)}>
      <Icon icon={value ? CheckIcon : MinusIcon} size="sm" color="inherit" />
    </span>
  );
}

// ============= PLAN CARD =============

function PlanCard({plan, estimate, isBest, onPick}: {plan: Plan; estimate: Estimate; isBest: boolean; onPick: () => void}) {
  const {people, events, billing} = estimate;
  const isFree = plan.extra === 0;
  const total = billOf(plan, estimate);
  const extra = extraOf(plan, events);
  const limit = people > (plan.maxPeople ?? Infinity) ? \`Stops at \${plan.maxPeople} people. You have \${people}.\` : \`Stops at \${plan.events}M events. You have \${events}M.\`;
  return (
    <article aria-label={plan.name} {...stylex.props(s.panel, s.plan, isBest && s.planBest)}>
      <div {...stylex.props(s.planHead)}>
        <h2 {...stylex.props(s.planName)}>{plan.name}</h2>
        {isBest && <span {...stylex.props(s.best)}>Lowest cost for you</span>}
      </div>
      <div {...stylex.props(s.quiet)}>{plan.audience}</div>
      <div {...stylex.props(s.price)}>
        <span {...stylex.props(s.priceBig)}>{usd(plan.price[billing])}</span>
        <span {...stylex.props(s.quiet, s.small)}>{isFree ? 'for good' : 'per person each month'}</span>
      </div>
      <div {...stylex.props(s.bill)}>
        {isFree ? (
          fits(plan, estimate) ? (
            <span>Covers {peopleText(people)} and {events}M events.</span>
          ) : (
            <span {...stylex.props(s.quiet)}>{limit}</span>
          )
        ) : (
          <>
            <span {...stylex.props(s.strong)}>{usd(total)} a month</span> for {peopleText(people)}
            <div {...stylex.props(s.quiet, s.small)}>{extra > 0 ? \`Includes \${usd(extra)} for \${events - plan.events}M extra events\` : \`\${events}M events are included\`}</div>
          </>
        )}
      </div>
      <Button variant={isBest ? 'primary' : 'secondary'} size="lg" width="100%" label={plan.action} onClick={onPick} />
      <div {...stylex.props(s.featureLead)}>{plan.lead}</div>
      <ul {...stylex.props(s.features)}>
        {plan.features.map(feature => (
          <li key={feature} {...stylex.props(s.feature)}>
            <span {...stylex.props(s.tick, !isBest && s.tickPlain)}>
              <Icon icon={CheckIcon} size="sm" color="inherit" />
            </span>
            {feature}
          </li>
        ))}
      </ul>
    </article>
  );
}

// ============= COST CHART =============

const CHART_H = 300;
const TOP = 14;
const BOTTOM = 34;

/** Bill by events for Team and Business. Press or drag to change the estimate. */
function CostChart({estimate, onEvents}: {estimate: Estimate; onEvents: (events: number) => void}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref);
  const team = planOf('team');
  const business = planOf('business');
  const isNarrow = width < 560;
  const left = 52;
  const right = isNarrow ? 12 : 84;
  const peak = Math.max(billOf(team, {...estimate, events: MAX_EVENTS}), billOf(business, {...estimate, events: MAX_EVENTS}));
  const step = [50, 100, 200, 250, 500, 1000, 2000, 2500].find(size => peak / size <= 5) ?? 2500;
  const max = Math.ceil(peak / step) * step;
  const x = (events: number) => left + ((events - 1) / (MAX_EVENTS - 1)) * Math.max(0, width - left - right);
  const y = (cost: number) => TOP + (1 - cost / max) * (CHART_H - TOP - BOTTOM);
  const pathOf = (plan: Plan) => [1, plan.events, MAX_EVENTS].map((events, index) => \`\${index === 0 ? 'M' : 'L'}\${x(events)} \${y(billOf(plan, {...estimate, events}))}\`).join('');
  const crossing = crossingOf(estimate);
  const lines = [
    {plan: team, color: 'var(--pp-team)'},
    {plan: business, color: 'var(--pp-business)'},
  ];
  const nowTeam = billOf(team, estimate);
  const nowBusiness = billOf(business, estimate);
  const isLeftSide = x(estimate.events) > width * 0.62;

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left - left) / (box.width - left - right);
    onEvents(Math.min(MAX_EVENTS, Math.max(1, Math.round(1 + share * (MAX_EVENTS - 1)))));
  };

  return (
    <div
      ref={ref}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={event => {
        if (event.buttons === 1) move(event);
      }}
      {...stylex.props(s.chart)}>
      {width > 0 && (
        <svg width={width} height={CHART_H} role="img" aria-label={\`At \${estimate.events}M events, Team is \${usd(nowTeam)} and Business is \${usd(nowBusiness)} a month\`} style={{overflow: 'visible', display: 'block'}}>
          {Array.from({length: max / step + 1}, (_, index) => index * step).map(tick => (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} stroke="var(--pp-grid)" />
              <text x={left - 12} y={y(tick) + 4} textAnchor="end" fill="var(--color-text-secondary)" {...stylex.props(s.chartText)}>
                {usd(tick)}
              </text>
            </g>
          ))}
          {[1, 5, 10, 15, 20, 25, 30].map(tick => (
            <text key={tick} x={x(tick)} y={CHART_H - 8} textAnchor="middle" fill="var(--color-text-secondary)" {...stylex.props(s.chartText)}>
              {tick}M
            </text>
          ))}
          {crossing != null && (
            <g>
              <line x1={x(crossing)} x2={x(crossing)} y1={y(billOf(team, {...estimate, events: crossing}))} y2={y(0)} stroke="var(--color-text-secondary)" strokeDasharray="2 4" />
              <circle cx={x(crossing)} cy={y(billOf(team, {...estimate, events: crossing}))} r="5" fill="var(--color-background-card)" stroke="var(--color-text-primary)" strokeWidth="1.5" />
            </g>
          )}
          {lines.map(({plan, color}) => (
            <g key={plan.id}>
              <path d={pathOf(plan)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {!isNarrow && (
                <text x={width - right + 12} y={y(billOf(plan, {...estimate, events: MAX_EVENTS})) + 4} fill={color} fontWeight="600" {...stylex.props(s.chartText)}>
                  {plan.name}
                </text>
              )}
            </g>
          ))}
          <line x1={x(estimate.events)} x2={x(estimate.events)} y1={TOP} y2={y(0)} stroke="var(--color-text-primary)" strokeWidth="1.5" />
          {lines.map(({plan, color}) => (
            <circle key={plan.id} cx={x(estimate.events)} cy={y(billOf(plan, estimate))} r="5.5" fill={color} stroke="var(--color-background-card)" strokeWidth="2" />
          ))}
          <g transform={\`translate(\${x(estimate.events) + (isLeftSide ? -12 : 12)} \${TOP + 10})\`} {...stylex.props(s.chartText)}>
            {[
              {text: \`\${estimate.events}M events\`, fill: 'var(--color-text-primary)'},
              {text: \`Team \${usd(nowTeam)}\`, fill: 'var(--pp-team)'},
              {text: \`Business \${usd(nowBusiness)}\`, fill: 'var(--pp-business)'},
            ].map((row, index) => (
              <text key={row.text} y={index * 18} textAnchor={isLeftSide ? 'end' : 'start'} fill={row.fill} fontWeight="600" stroke="var(--color-background-card)" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">
                {row.text}
              </text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}

// ============= CHECKOUT =============

type Pick = PlanId | 'enterprise';

function Checkout({pick, estimate, onClose}: {pick: Pick; estimate: Estimate; onClose: () => void}) {
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [isTried, setIsTried] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const isSales = pick === 'enterprise';
  const plan = isSales ? null : planOf(pick);
  const isEmailBad = !/^\\S+@\\S+\\.\\S{2,}$/.test(email.trim());
  const isCompanyBad = company.trim() === '';
  const {people, events, billing} = estimate;
  const total = plan == null ? 0 : billOf(plan, estimate);
  const extra = plan == null ? 0 : extraOf(plan, events);
  const isPaid = plan != null && plan.extra > 0;

  if (isDone) {
    return (
      <>
        <DialogHeader title={isSales ? 'We will write to you today' : 'Check your email'} onOpenChange={onClose} />
        <div {...stylex.props(s.done)}>
          <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" {...stylex.props(s.doneMark)}>
            <circle cx="22" cy="22" r="22" fill="var(--color-accent-muted)" />
            <path d="m14 22.6 5.6 5.6L30.4 17" fill="none" stroke="var(--color-text-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            {isSales ? \`Someone who knows large accounts will email \${email.trim()} before 5 PM.\` : \`We sent a link to \${email.trim()}. Open it to set up \${company.trim()}\${isPaid ? '. Your 14 days start when you do.' : '.'}\`}
          </div>
          <Button variant="primary" label="Done" onClick={onClose} />
        </div>
      </>
    );
  }

  return (
    <>
      <DialogHeader title={isSales ? 'Talk to sales' : isPaid ? \`Try \${plan.name} for 14 days\` : 'Start with Starter'} subtitle={isPaid ? 'No card needed until the trial ends.' : undefined} onOpenChange={onClose} />
      <form
        noValidate
        onSubmit={event => {
          event.preventDefault();
          setIsTried(true);
          if (!isEmailBad && !isCompanyBad) setIsDone(true);
        }}
        {...stylex.props(s.form)}>
        <TextInput label="Work email" type="email" autoComplete="off" value={email} onChange={setEmail} placeholder="you@company.com" status={isTried && isEmailBad ? {type: 'error', message: 'Enter an email address'} : undefined} />
        <TextInput label="Company" autoComplete="off" value={company} onChange={setCompany} status={isTried && isCompanyBad ? {type: 'error', message: 'Enter your company name'} : undefined} />
        {isPaid && (
          <dl {...stylex.props(s.receipt)}>
            <dt {...stylex.props(s.quiet)}>{peopleText(people)} at {usd(plan.price[billing])}</dt>
            <dd {...stylex.props(s.receiptEnd)}>{usd(plan.price[billing] * people)}</dd>
            <dt {...stylex.props(s.quiet)}>{extra > 0 ? \`\${events - plan.events}M extra events\` : \`\${events}M events\`}</dt>
            <dd {...stylex.props(s.receiptEnd)}>{extra > 0 ? usd(extra) : 'Included'}</dd>
            <dt {...stylex.props(s.receiptTotal)}>After the trial</dt>
            <dd {...stylex.props(s.receiptEnd, s.receiptTotal)}>{usd(total)} a month</dd>
          </dl>
        )}
        <div {...stylex.props(s.formEnd)}>
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          <Button variant="primary" type="submit" label={isSales ? 'Send' : isPaid ? 'Start trial' : 'Create account'} />
        </div>
      </form>
    </>
  );
}

// ============= COMPARISON =============

function Comparison({billing, best}: {billing: Billing; best: PlanId}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [isDiffOnly, setIsDiffOnly] = useState(false);
  const [shown, setShown] = useState<PlanId>('team');
  const columns = PLANS.map((plan, index) => ({plan, index})).filter(({plan}) => !isPhone || plan.id === shown);
  const groups = COMPARE.map(group => ({...group, rows: group.rows.filter(row => !isDiffOnly || new Set(row.cells).size > 1)})).filter(group => group.rows.length > 0);
  return (
    <section aria-labelledby="compare-title">
      <div {...stylex.props(s.tableBar)}>
        <h2 id="compare-title" {...stylex.props(s.sectionTitle)}>
          Compare plans
        </h2>
        <Switch label="Only show differences" labelPosition="start" value={isDiffOnly} onChange={setIsDiffOnly} />
        {isPhone && (
          <div {...stylex.props(s.tablePick)}>
            <SegmentedControl label="Plan to show" layout="fill" value={shown} onChange={value => setShown(value as PlanId)}>
              {PLANS.map(plan => (
                <SegmentedControlItem key={plan.id} value={plan.id} label={plan.name} />
              ))}
            </SegmentedControl>
          </div>
        )}
      </div>
      <div {...stylex.props(s.panel, s.tableWrap)}>
        <table {...stylex.props(s.table)}>
          <thead>
            <tr>
              <th scope="col" {...stylex.props(s.colHead, s.corner)}>
                Feature
              </th>
              {columns.map(({plan}) => (
                <th key={plan.id} scope="col" {...stylex.props(s.colHead, plan.id === best && s.headBest)}>
                  {plan.name}
                  <span {...stylex.props(s.colPrice)}>{plan.extra === 0 ? 'Free' : \`\${usd(plan.price[billing])} per person\`}</span>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(group => (
            <tbody key={group.name}>
              <tr>
                <th scope="rowgroup" {...stylex.props(s.groupHead)}>
                  {group.name}
                </th>
                {columns.map(({plan}) => (
                  <td key={plan.id} {...stylex.props(plan.id === best && s.cellBest)} />
                ))}
              </tr>
              {group.rows.map(row => (
                <tr key={row.label}>
                  <th scope="row" {...stylex.props(s.cell)}>
                    {row.label}
                  </th>
                  {columns.map(({plan, index}) => (
                    <td key={plan.id} {...stylex.props(s.cell, plan.id === best && s.cellBest)}>
                      <CompareCell value={row.cells[index]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function PricingPlans() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [people, setPeople] = useState(12);
  const [events, setEvents] = useState(4);
  const [billing, setBilling] = useState<Billing>('yearly');
  const [pick, setPick] = useState<Pick | null>(null);
  const questionsRef = useRef<HTMLElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);

  const estimate: Estimate = {people, events, billing};
  const best = bestOf(estimate);
  const crossing = crossingOf(estimate);
  const team = planOf('team');
  const saved = (team.price.monthly - team.price.yearly) * people * 12;
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <BeaconMark />
                Beacon
              </div>
              <nav aria-label="Pricing page" {...stylex.props(s.links)}>
                <Button variant="ghost" label="Compare plans" onClick={() => go(compareRef)} />
                <Button variant="ghost" label="Questions" onClick={() => go(questionsRef)} />
                <Button variant="ghost" label="Talk to sales" onClick={() => setPick('enterprise')} />
              </nav>
              <Button variant="primary" label="Start free" onClick={() => setPick('starter')} />
              {isPhone && (
                <DropdownMenu
                  hasChevron={false}
                  button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}}
                  items={[
                    {label: 'Compare plans', onClick: () => go(compareRef)},
                    {label: 'Questions', onClick: () => go(questionsRef)},
                    {label: 'Talk to sales', onClick: () => setPick('enterprise')},
                  ]}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <div {...stylex.props(s.page)}>
              <section aria-label="Plans">
                <h1 {...stylex.props(s.headline)}>Pay for people and events. That is the whole bill.</h1>
                <p {...stylex.props(s.headNote)}>Set your team and traffic to see what each plan would cost.</p>

                <div {...stylex.props(s.panel, s.estimator)}>
                  <div {...stylex.props(s.dial)}>
                    <div {...stylex.props(s.dialHead)}>
                      <span>People who build reports</span>
                      <span {...stylex.props(s.dialValue)}>{people}</span>
                    </div>
                    <Slider label="People who build reports" isLabelHidden valueDisplay="none" min={1} max={MAX_PEOPLE} value={people} onChange={setPeople} formatValue={peopleText} />
                  </div>
                  <div {...stylex.props(s.dial)}>
                    <div {...stylex.props(s.dialHead)}>
                      <span>Events each month</span>
                      <span {...stylex.props(s.dialValue)}>{events}M</span>
                    </div>
                    <Slider label="Events each month" isLabelHidden valueDisplay="none" min={1} max={MAX_EVENTS} value={events} onChange={setEvents} formatValue={value => \`\${value} million\`} />
                  </div>
                  <div {...stylex.props(s.billing)}>
                    <SegmentedControl label="Billing" layout={isPhone ? 'fill' : 'hug'} value={billing} onChange={value => setBilling(value as Billing)}>
                      <SegmentedControlItem value="monthly" label="Monthly" />
                      <SegmentedControlItem value="yearly" label="Yearly, save 20%" />
                    </SegmentedControl>
                  </div>
                </div>

                <div {...stylex.props(s.plans)}>
                  {PLANS.map(plan => (
                    <PlanCard key={plan.id} plan={plan} estimate={estimate} isBest={plan.id === best} onPick={() => setPick(plan.id)} />
                  ))}
                </div>

                <div {...stylex.props(s.panel, s.enterprise)}>
                  <div>
                    <Heading level={2} xstyle={s.planName}>
                      Enterprise
                    </Heading>
                    <div {...stylex.props(s.quiet)}>For more than {MAX_EVENTS}M events, your own data region, or a signed security review.</div>
                  </div>
                  <Button size="lg" label="Talk to sales" onClick={() => setPick('enterprise')} />
                </div>
              </section>

              <section aria-labelledby="chart-title">
                <h2 id="chart-title" {...stylex.props(s.sectionTitle)}>
                  {crossing == null ? \`For \${peopleText(people)}, Team always costs less\` : \`Business costs less after \${crossing % 1 === 0 ? crossing : crossing.toFixed(1)}M events\`}
                </h2>
                <p {...stylex.props(s.sectionNote)}>
                  Monthly bill for {peopleText(people)}, {billing === 'yearly' ? 'with seats paid yearly' : 'paid monthly'}. Drag across the chart to try other traffic.
                  {billing === 'monthly' && people > 1 ? \` Paying yearly on Team would save \${usd(saved)} a year.\` : ''}
                </p>
                <div {...stylex.props(s.panel, s.chartPanel)}>
                  <CostChart estimate={estimate} onEvents={setEvents} />
                </div>
              </section>

              <div ref={compareRef}>
                <Comparison billing={billing} best={best} />
              </div>

              <section ref={questionsRef} aria-labelledby="faq-title" {...stylex.props(s.faq)}>
                <div>
                  <h2 id="faq-title" {...stylex.props(s.sectionTitle)}>
                    Questions
                  </h2>
                  <p {...stylex.props(s.sectionNote)}>Something else? Write to help@beacon.example.</p>
                </div>
                <CollapsibleGroup type="multiple" defaultValue={['event']} hasDividers density="spacious">
                  {QUESTIONS.map(({id, q, a}) => (
                    <Collapsible key={id} value={id} trigger={<span {...stylex.props(s.question)}>{q}</span>}>
                      <p {...stylex.props(s.answer)}>{a}</p>
                    </Collapsible>
                  ))}
                </CollapsibleGroup>
              </section>
            </div>
          </LayoutContent>
        }
      />
      <Dialog isOpen={pick != null} onOpenChange={() => setPick(null)} width={440} purpose="form" padding={5}>
        {pick != null && <Checkout key={pick} pick={pick} estimate={estimate} onClose={() => setPick(null)} />}
      </Dialog>
    </div>
  );
}
`;export{e as default};