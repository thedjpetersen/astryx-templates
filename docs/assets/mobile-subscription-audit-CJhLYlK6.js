var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Prune: subscriptions as a map of the month's money, cut where it is wasted.
 *
 * Frame: header, monthly figure, a treemap of every plan, the plans by cost per
 *   use, and a dock with the yearly saving. Sheets decide one plan and review all.
 * Responsive contract: the map is laid out in percentages of its box, so it holds
 *   at any width. From 480px up the column stays 430px wide and centered.
 * Container policy: tiles are colored by how little a plan is used; the list is
 *   flat rows on Astryx surface tokens.
 * Fixture policy: ten plans on July 6, 2026, in cents. Cost per use, tile area,
 *   both totals and every saving are computed from price and the 30-day record.
 */

import {useEffect, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowRightIcon, CheckIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--color-accent': 'light-dark(#5B1E46, #F2A8D3)',
  '--color-on-accent': 'light-dark(#FFFFFF, #38092A)',
  '--waste': 'light-dark(#5B1E46, #F2A8D3)',
  '--waste-ink': 'light-dark(#FFFFFF, #38092A)',
  '--some': 'light-dark(#A4538A, #8A4774)',
  '--some-ink': 'light-dark(#FFFFFF, #FFFFFF)',
  '--good': 'light-dark(#EFDCE8, #3E2A37)',
  '--good-ink': 'light-dark(#43163A, #F3DCEA)',
  '--cut': 'light-dark(#C9B3C1, #6A5562)',
  '--save': 'light-dark(#3E7A12, #A8E06A)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'none'},
});

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Verdict = 'keep' | 'less' | 'pause' | 'cancel';
interface Plan {
  id: string;
  name: string;
  what: string;
  cents: number;
  /** Days in the last 30 it was opened, 1 is 30 days ago. */
  days: number[];
  verb: string;
  renews: string;
  less?: {name: string; cents: number; why: string};
  color: string;
  mark: ReactNode;
}

const every = (step: number, from = 1) => Array.from({length: 30}, (_, i) => i + 1).filter(d => d >= from && (d - from) % step === 0);

const PLANS: Plan[] = [
  {id: 'gym', name: 'Gymly', what: 'Gym', cents: 2900, days: [4, 11], verb: 'visit', renews: 'July 12', less: {name: 'Off-peak', cents: 1500, why: 'Both visits were before 3 PM'}, color: '#D4472F', mark: <path d="M10 18v12M15 14v20M33 14v20M38 18v12M15 24h18" />},
  {id: 'meals', name: 'MealKit', what: 'Two boxes', cents: 2400, days: [2], verb: 'box', renews: 'July 9', color: '#3E7A3A', mark: <path d="M9 22h30c0 10-6 16-15 16S9 32 9 22ZM18 16q-3-4 0-8M25 16q-3-4 0-8M32 16q-3-4 0-8" />},
  {id: 'tv', name: 'Harbor TV', what: 'Four screens', cents: 1899, days: [], verb: 'watch', renews: 'July 21', less: {name: 'One screen', cents: 799, why: 'You have only ever used one'}, color: '#1F5FA8', mark: <path d="M9 14h30v20H9ZM18 39h12M21 20l8 4-8 4Z" />},
  {id: 'stream', name: 'Streamly', what: 'Shows and films', cents: 1799, days: every(2), verb: 'watch', renews: 'July 10', less: {name: 'With ads', cents: 899, why: 'About 4 minutes an hour'}, color: '#7A3FC0', mark: <path d="M14 10l22 14-22 14Z" />},
  {id: 'photo', name: 'FrameLab', what: 'Photo editing', cents: 1499, days: [9, 17, 18], verb: 'edit', renews: 'July 28', less: {name: 'Mobile only', cents: 499, why: 'All 3 edits were on your phone'}, color: '#0F7C86', mark: <path d="M9 9h30v30H9ZM9 32l9-10 8 9 5-5 8 8M30 17h.1" />},
  {id: 'news', name: 'Daily Ledger', what: 'News', cents: 1200, days: every(1), verb: 'read', renews: 'July 14', color: '#2B2B2B', mark: <path d="M11 9h26v30H11ZM17 17h14M17 24h14M17 31h8" />},
  {id: 'music', name: 'Tempo', what: 'Music', cents: 1099, days: every(1), verb: 'listen', renews: 'July 10', color: '#C22A6B', mark: <path d="M18 34V12l18-4v22M18 34a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0ZM36 30a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0Z" />},
  {id: 'cloud', name: 'Puff', what: '2 TB storage', cents: 999, days: every(3), verb: 'sync', renews: 'July 18', less: {name: '200 GB', cents: 299, why: 'You use 120 GB'}, color: '#2F6FED', mark: <path d="M14 34a8 8 0 0 1 0-16 11 11 0 0 1 21 3 7 7 0 0 1-1 13Z" />},
  {id: 'arcade', name: 'Arcade', what: 'Games', cents: 699, days: [20, 21, 27], verb: 'game', renews: 'August 2', color: '#B8720A', mark: <path d="M12 16h24a7 7 0 0 1 7 8l-1 9-8-5H14l-8 5-1-9a7 7 0 0 1 7-8ZM15 19v6M12 22h6M32 22h.1M36 20h.1" />},
  {id: 'vpn', name: 'Drift', what: 'Private browsing', cents: 599, days: every(4), verb: 'use', renews: 'July 30', color: '#3A4A66', mark: <path d="M24 7l14 5v11c0 9-6 15-14 18-8-3-14-9-14-18V12ZM18 24l4 4 8-9" />},
];
const SUGGESTED: Record<string, Verdict> = {meals: 'cancel', tv: 'cancel', cloud: 'less'};

const money = (cents: number) => (cents % 100 === 0 ? \`$\${(cents / 100).toLocaleString('en-US')}\` : \`$\${(cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2})}\`);

function priceAfter(plan: Plan, verdict: Verdict): number {
  if (verdict === 'cancel') return 0;
  if (verdict === 'less' && plan.less != null) return plan.less.cents;
  return plan.cents;
}
/** A pause is worth two months of the year; the others count in full. */
function savedInYear(plan: Plan, verdict: Verdict): number {
  return verdict === 'pause' ? plan.cents * 2 : (plan.cents - priceAfter(plan, verdict)) * 12;
}
const perUse = (plan: Plan) => (plan.days.length === 0 ? Infinity : plan.cents / plan.days.length);
type Level = 'waste' | 'some' | 'good';
const levelOf = (plan: Plan): Level => (perUse(plan) > 1200 ? 'waste' : perUse(plan) > 200 ? 'some' : 'good');
function useLine(plan: Plan): string {
  const n = plan.days.length;
  if (n === 0) return 'Not opened in 30 days';
  return \`\${n} \${n === 1 ? plan.verb : plan.verb === 'watch' ? 'watches' : plan.verb === 'box' ? 'boxes' : \`\${plan.verb}s\`}, \${money(Math.round(perUse(plan)))} each\`;
}

// ---------------------------------------------------------------------------
// TREEMAP — squarified, in a 366 by 292 box.
// ---------------------------------------------------------------------------

interface Tile {
  plan: Plan;
  x: number;
  y: number;
  w: number;
  h: number;
}
const MAP = {w: 366, h: 292};

function layOut(plans: Plan[]): Tile[] {
  const sorted = [...plans].sort((a, b) => b.cents - a.cents);
  const total = sorted.reduce((s, p) => s + p.cents, 0);
  // Tiny plans still get a tile big enough to read and tap.
  const size = (p: Plan) => Math.max(p.cents, total * 0.064);
  const sum = sorted.reduce((s, p) => s + size(p), 0);
  const scale = (MAP.w * MAP.h) / Math.max(1, sum);
  const tiles: Tile[] = [];
  let box = {x: 0, y: 0, w: MAP.w, h: MAP.h};
  let rest = sorted;
  while (rest.length > 0) {
    const side = Math.min(box.w, box.h);
    const worst = (n: number) => {
      const areas = rest.slice(0, n).map(p => size(p) * scale);
      const thick = areas.reduce((a, b) => a + b, 0) / side;
      return Math.max(...areas.map(a => Math.max(thick / (a / thick), a / thick / thick)));
    };
    let n = 1;
    while (n < rest.length && worst(n + 1) <= worst(n)) n += 1;
    const row = rest.slice(0, n);
    const thick = row.reduce((a, p) => a + size(p) * scale, 0) / side;
    let along = 0;
    for (const plan of row) {
      const length = (size(plan) * scale) / thick;
      tiles.push(box.w >= box.h ? {plan, x: box.x, y: box.y + along, w: thick, h: length} : {plan, x: box.x + along, y: box.y, w: length, h: thick});
      along += length;
    }
    box = box.w >= box.h ? {...box, x: box.x + thick, w: box.w - thick} : {...box, y: box.y + thick, h: box.h - thick};
    rest = rest.slice(n);
  }
  return tiles;
}

const HATCH = 'repeating-linear-gradient(135deg, var(--cut) 0 2px, transparent 2px 8px)';

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  grow: {flexGrow: 1, minWidth: 0},
  block: {display: 'block', flexShrink: 0},
  list: {margin: 0, padding: 0, listStyleType: 'none'},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  sub: {margin: 0, fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  sheet: {display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '8px'},
  sheetHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '44px'},
  toastDock: {position: 'absolute', insetInline: '12px', bottom: '92px', zIndex: 30, pointerEvents: 'none'},
  toast: {display: 'flex', alignItems: 'center', minHeight: '52px', paddingInlineStart: '18px', paddingInlineEnd: '4px', borderRadius: '18px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', pointerEvents: 'auto', animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '10px', paddingInlineEnd: '10px', fontSize: '15px', lineHeight: '20px', fontWeight: 550},
  toastButton: {height: '44px', paddingInline: '16px', borderWidth: 0, borderRadius: '14px', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': '2px'}, outlineStyle: 'solid', outlineColor: 'currentColor', outlineOffset: '-4px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  hero: {paddingInline: '20px', paddingBottom: '14px'},
  figure: {display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap'},
  big: {margin: 0, fontSize: '50px', lineHeight: '54px', fontWeight: 700, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'},
  was: {fontSize: '20px', color: 'var(--color-text-secondary)', textDecorationLine: 'line-through', fontVariantNumeric: 'tabular-nums'},
  map: {position: 'relative', marginInline: '10px', aspectRatio: '366 / 292', flexShrink: 0},
  tile: {position: 'absolute', transitionProperty: 'left, top, width, height', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'var(--ease-standard)', padding: '2px', outlineOffset: '-3px', borderRadius: '14px'},
  face: {position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', overflow: 'hidden', borderRadius: '13px', padding: '9px', transitionProperty: 'background-color, color', transitionDuration: '200ms'},
  flat: {flexDirection: 'row', alignItems: 'center'},
  waste: {backgroundColor: 'var(--waste)', color: 'var(--waste-ink)'},
  some: {backgroundColor: 'var(--some)', color: 'var(--some-ink)'},
  good: {backgroundColor: 'var(--good)', color: 'var(--good-ink)'},
  gone: {backgroundColor: 'transparent', color: 'var(--color-text-secondary)', boxShadow: 'inset 0 0 0 2px var(--cut)'},
  hatch: {position: 'absolute', insetInline: 0, bottom: 0, backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 2px var(--cut)', transitionProperty: 'height', transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'}},
  tileName: {position: 'relative', fontSize: '14px', lineHeight: '17px', fontWeight: 650, overflowWrap: 'anywhere'},
  tileBig: {fontSize: '17px', lineHeight: '21px'},
  tilePrice: {position: 'relative', fontSize: '14px', lineHeight: '17px', fontWeight: 550, fontVariantNumeric: 'tabular-nums'},
  chip: {alignSelf: 'flex-start', paddingInline: '5px', marginInline: '-3px', borderRadius: '6px', backgroundColor: 'var(--color-background-surface)', color: 'var(--color-text-primary)'},
  struck: {textDecorationLine: 'line-through'},
  key: {margin: 0, paddingInline: '20px', paddingTop: '10px', fontSize: '15px', lineHeight: '21px', color: 'var(--color-text-secondary)'},
  listHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInlineStart: '20px', paddingInlineEnd: '8px', minHeight: '52px', marginTop: '6px'},
  clear: {height: '44px', paddingInline: '12px', borderRadius: '14px', fontSize: '15px', fontWeight: 600, color: 'var(--color-text-secondary)'},
  row: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '72px', paddingInline: '20px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  mark: {display: 'block', flexShrink: 0, borderRadius: '14px'},
  end: {display: 'grid', justifyItems: 'end', fontVariantNumeric: 'tabular-nums'},
  price: {fontSize: '17px', lineHeight: '23px', fontWeight: 650},
  saved: {fontSize: '15px', lineHeight: '21px', fontWeight: 600, color: 'var(--save)'},
  days: {display: 'grid', gridTemplateColumns: 'repeat(15, 1fr)', gap: '6px'},
  day: {aspectRatio: '1', borderRadius: '50%', backgroundColor: 'var(--color-background-muted)', boxShadow: 'inset 0 0 0 1px var(--color-border)'},
  dayOn: {backgroundColor: 'var(--waste)', boxShadow: 'none'},
  daysNote: {display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '14px', color: 'var(--color-text-secondary)'},
  choices: {display: 'grid'},
  choice: {display: 'flex', alignItems: 'center', gap: '14px', width: '100%', minHeight: '64px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  radio: {display: 'grid', placeItems: 'center', width: '28px', height: '28px', flexShrink: 0, borderRadius: '14px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'var(--color-text-secondary)', color: 'transparent'},
  radioOn: {borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  dock: {flexShrink: 0, display: 'flex', alignItems: 'center', gap: '14px', paddingInlineStart: '20px', paddingInlineEnd: '12px', paddingTop: '12px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  dockFigure: {margin: 0, fontSize: '24px', lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em', fontVariantNumeric: 'tabular-nums', color: 'var(--save)'},
  quiet: {color: 'var(--color-text-secondary)'},
  total: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px'},
  subject: {display: 'flex', alignItems: 'center', gap: '14px'},
});
const FACE = {waste: styles.waste, some: styles.some, good: styles.good};

function Mark({plan, size}: {plan: Plan; size: number}) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden {...stylex.props(styles.mark)} style={{backgroundColor: plan.color}}>
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="translate(6 6) scale(0.75)">
        {plan.mark}
      </g>
    </svg>
  );
}

function PruneMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden {...stylex.props(styles.block)}>
      <path d="M17 9c8-2 13 4 12 11S22 31 16 30 4 24 5 17s5-10 12-8Z" fill="var(--waste)" />
      <path d="M17 9q-6 9-3 20" fill="none" stroke="var(--color-background-surface)" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      <path d="M17 9V3" stroke="#6B4A2D" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M18 7c1-5 5-7 10-6 0 5-5 7-10 6Z" fill="var(--save)" />
    </svg>
  );
}

const CHANGE: Record<Verdict, string> = {keep: 'Keep', less: 'Move to', pause: 'Pause for two months', cancel: 'Cancel'};

export default function MobileSubscriptionAuditTemplate() {
  const [plans, setPlans] = useState(PLANS);
  const [verdicts, setVerdicts] = useState(SUGGESTED);
  const [banked, setBanked] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState('gym');
  const [isReviewing, setReviewing] = useState(false);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const verdictOf = (id: string): Verdict => verdicts[id] ?? 'keep';
  const before = plans.reduce((sum, p) => sum + p.cents, 0);
  const after = plans.reduce((sum, p) => sum + priceAfter(p, verdictOf(p.id)), 0);
  const changes = plans.filter(p => verdictOf(p.id) !== 'keep');
  const yearly = changes.reduce((sum, p) => sum + savedInYear(p, verdictOf(p.id)), 0);
  const tiles = layOut(plans);
  const ranked = [...plans].sort((a, b) => perUse(b) - perUse(a) || b.cents - a.cents);
  const shown = PLANS.find(p => p.id === lastOpen) ?? PLANS[0];
  const live = plans.find(p => p.id === lastOpen) ?? shown;

  const decide = (id: string, verdict: Verdict) => setVerdicts({...verdicts, [id]: verdict});
  const show = (id: string) => {
    setLastOpen(id);
    setOpen(id);
  };
  const apply = () => {
    const saved = {plans, verdicts, banked};
    setPlans(
      plans.flatMap(p => {
        const verdict = verdictOf(p.id);
        if (verdict === 'cancel') return [];
        if (verdict === 'less' && p.less != null) return [{...p, cents: p.less.cents, what: p.less.name, less: undefined}];
        return [p];
      }),
    );
    setVerdicts({});
    setBanked(banked + yearly);
    setReviewing(false);
    setToast({
      text: \`Done. \${money(yearly)} a year stays with you\`,
      undo: () => {
        setPlans(saved.plans);
        setVerdicts(saved.verdicts);
        setBanked(saved.banked);
      },
    });
  };

  const options: {id: Verdict; title: string; note: string}[] = [
    {id: 'keep', title: \`Keep it, \${money(live.cents)} a month\`, note: \`Renews \${live.renews}\`},
    ...(live.less == null ? [] : [{id: 'less' as const, title: \`\${live.less.name}, \${money(live.less.cents)} a month\`, note: live.less.why}]),
    {id: 'pause', title: 'Pause for two months', note: 'Comes back on its own'},
    {id: 'cancel', title: 'Cancel', note: \`Works until \${live.renews}\`},
  ];

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <div {...stylex.props(styles.scroll)}>
          <header {...stylex.props(styles.header)}>
            <span {...stylex.props(styles.brand)}>
              <PruneMark />
              <Heading level={1}>Prune</Heading>
            </span>
          </header>
          <div {...stylex.props(styles.hero)} aria-live="polite">
            <div {...stylex.props(styles.figure)}>
              <p {...stylex.props(styles.big)}>{money(after)}</p>
              {after !== before ? <span {...stylex.props(styles.was)}>{money(before)}</span> : null}
            </div>
            <p {...stylex.props(styles.sub)}>
              {banked > 0 ? \`A month. You have cut \${money(banked)} a year\` : \`A month, for \${plans.filter(p => verdictOf(p.id) !== 'cancel').length} subscriptions\`}
            </p>
          </div>

          <div role="group" aria-label="Subscriptions by cost" {...stylex.props(styles.map)}>
            {tiles.map(({plan, x, y, w, h}) => {
              const verdict = verdictOf(plan.id);
              const isGone = verdict === 'cancel';
              const share = 1 - priceAfter(plan, verdict) / plan.cents;
              return (
                <button
                  key={plan.id}
                  type="button"
                  aria-label={\`\${plan.name}, \${money(plan.cents)} a month, \${useLine(plan)}\`}
                  {...stylex.props(styles.press, styles.tile)}
                  style={{left: \`\${(x / MAP.w) * 100}%\`, top: \`\${(y / MAP.h) * 100}%\`, width: \`\${(w / MAP.w) * 100}%\`, height: \`\${(h / MAP.h) * 100}%\`}}
                  onClick={() => show(plan.id)}>
                  <span {...stylex.props(styles.face, FACE[levelOf(plan)], isGone && styles.gone, h < 46 && styles.flat)} style={isGone ? {backgroundImage: HATCH} : undefined}>
                    {share > 0 && !isGone ? <span {...stylex.props(styles.hatch)} style={{height: \`\${share * 100}%\`, backgroundImage: HATCH}} /> : null}
                    <span {...stylex.props(styles.tileName, plan.cents > 1700 && styles.tileBig, (isGone || share > 0.5) && styles.chip, isGone && styles.struck)}>{plan.name}</span>
                    <span {...stylex.props(styles.tilePrice, share > 0 && styles.chip)}>{verdict === 'pause' ? 'Paused' : isGone ? 'Cut' : money(priceAfter(plan, verdict))}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p {...stylex.props(styles.key)}>Bigger costs more. Bolder is barely used.</p>

          <div {...stylex.props(styles.listHead)}>
            <Heading level={2}>Worst value first</Heading>
            {changes.length > 0 ? (
              <button type="button" {...stylex.props(styles.press, styles.clear)} onClick={() => setVerdicts({})}>
                Keep all
              </button>
            ) : null}
          </div>
          <ul {...stylex.props(styles.list)}>
            {ranked.map(plan => {
              const verdict = verdictOf(plan.id);
              return (
                <li key={plan.id}>
                  <button type="button" {...stylex.props(styles.press, styles.row)} onClick={() => show(plan.id)}>
                    <Mark plan={plan} size={46} />
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title, verdict === 'cancel' && styles.struck)}>{plan.name}</p>
                      <p {...stylex.props(styles.sub)}>{useLine(plan)}</p>
                    </span>
                    <span {...stylex.props(styles.end)}>
                      <span {...stylex.props(styles.price)}>{money(priceAfter(plan, verdict))}</span>
                      {verdict !== 'keep' ? <span {...stylex.props(styles.saved)}>{verdict === 'cancel' ? 'Cut' : verdict === 'pause' ? 'Paused' : plan.less?.name}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div key={toast.text} {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? (
                <button
                  type="button"
                  {...stylex.props(styles.toastButton)}
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}>
                  Undo
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer {...stylex.props(styles.dock)}>
          <div {...stylex.props(styles.grow)} aria-live="polite">
            <p {...stylex.props(styles.dockFigure, yearly === 0 && styles.quiet)}>{money(yearly)}</p>
            <p {...stylex.props(styles.sub)}>{yearly === 0 ? 'Tap a tile to cut' : 'Saved in a year'}</p>
          </div>
          <Button
            label={changes.length === 0 ? 'Nothing to review' : \`Review \${changes.length} \${changes.length === 1 ? 'change' : 'changes'}\`}
            variant="primary"
            isDisabled={changes.length === 0}
            style={{height: 54, paddingInline: 22, fontSize: 17}}
            onClick={() => setReviewing(true)}
          />
        </footer>

        <BottomSheet label={live.name} isOpen={open !== null} onOpenChange={isOpen => setOpen(isOpen ? lastOpen : null)} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.subject)}>
              <Mark plan={live} size={56} />
              <div {...stylex.props(styles.grow)}>
                <Heading level={2}>{live.name}</Heading>
                <p {...stylex.props(styles.sub)}>{live.what}</p>
              </div>
            </div>
            <div role="img" aria-label={useLine(live)}>
              <div {...stylex.props(styles.days)}>
                {Array.from({length: 30}, (_, i) => (
                  <span key={i} {...stylex.props(styles.day, live.days.includes(i + 1) && styles.dayOn)} />
                ))}
              </div>
              <div {...stylex.props(styles.daysNote)}>
                <span>Last 30 days</span>
                <span>{useLine(live)}</span>
              </div>
            </div>
            <div role="radiogroup" aria-label="What to do" {...stylex.props(styles.choices)}>
              {options.map(o => {
                const isOn = verdictOf(live.id) === o.id;
                const saving = savedInYear(live, o.id);
                return (
                  <button key={o.id} type="button" role="radio" aria-checked={isOn} {...stylex.props(styles.press, styles.choice)} onClick={() => decide(live.id, o.id)}>
                    <span {...stylex.props(styles.radio, isOn && styles.radioOn)}>
                      <Icon icon={CheckIcon} size="sm" color="inherit" />
                    </span>
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title)}>{o.title}</p>
                      <p {...stylex.props(styles.sub)}>{o.note}</p>
                    </span>
                    {saving > 0 ? <span {...stylex.props(styles.saved)}>Save {money(saving)}</span> : null}
                  </button>
                );
              })}
            </div>
            <Button label="Done" variant="primary" width="100%" style={{height: 52, fontSize: 17}} onClick={() => setOpen(null)} />
          </div>
        </BottomSheet>

        <BottomSheet label="Review changes" isOpen={isReviewing} onOpenChange={setReviewing} height="hug" style={{maxWidth: 430}}>
          <div {...stylex.props(styles.sheet)}>
            <div {...stylex.props(styles.sheetHead)}>
              <Heading level={2}>Before you cut</Heading>
            </div>
            <div>
              {changes.map(plan => {
                const verdict = verdictOf(plan.id);
                return (
                  <div key={plan.id} {...stylex.props(styles.choice)}>
                    <Mark plan={plan} size={44} />
                    <span {...stylex.props(styles.grow)}>
                      <p {...stylex.props(styles.title)}>{plan.name}</p>
                      <p {...stylex.props(styles.sub)}>
                        {CHANGE[verdict]}
                        {verdict === 'less' ? \` \${plan.less?.name}\` : ''} on {plan.renews}
                      </p>
                    </span>
                    <span {...stylex.props(styles.saved)}>{money(savedInYear(plan, verdict))}</span>
                  </div>
                );
              })}
            </div>
            <div {...stylex.props(styles.total)}>
              <span {...stylex.props(styles.price)}>Saved in a year</span>
              <span {...stylex.props(styles.dockFigure)}>{money(yearly)}</span>
            </div>
            <Button
              label="Make these cuts"
              variant="primary"
              width="100%"
              endContent={<Icon icon={ArrowRightIcon} size="md" color="inherit" />}
              style={{height: 54, fontSize: 17}}
              onClick={apply}
            />
          </div>
        </BottomSheet>
      </main>
    </div>
  );
}
`;export{e as default};