var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * SaaS Landing Page — the home page for Relay, which runs one release across
 * web, iOS, Android, and an API and keeps the four together.
 *
 * Frame: LayoutHeader (mark, links, start) | LayoutContent, one scrolling
 * page: headline and sign-up, the release track, the release list, three
 * working feature panels, the price, questions, footer.
 *
 * The hero is a running track seen from above. Each platform is a lane, a
 * rollout is one lap, and the infield is the control desk. It opens with
 * Android stopped by a failed check so the first press shows what Relay does.
 *
 * Responsive contract:
 * - >=1244px: headline beside sign-up; the infield puts message and lanes side
 *   by side; feature panels sit in an uneven grid.
 * - 641-1243px: the lanes list moves under the track; columns stack below 960px.
 * - <=640px: the track turns upright, the infield shows only the message and
 *   its buttons, the lanes list moves below, links move to a menu.
 *
 * Container policy: the track is the only large object. Feature panels are
 * bordered because each holds a control; releases are rows.
 *
 * Fixture policy: fixed releases and crash rates. The lap advances on a timer
 * only after a press. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

const LANES = [
  {id: 'web', name: 'Web', speed: 1.1, held: 65},
  {id: 'ios', name: 'iOS', speed: 0.85, held: 62},
  {id: 'android', name: 'Android', speed: 0.8, held: 58},
  {id: 'api', name: 'API', speed: 1.2, held: 66},
] as const;
const ANDROID = 2;
const TRIP_AT = 58;
/** No lane may run further than this ahead of the slowest one. */
const LEAD = 9;

type ReleaseState = 'rolling' | 'live' | 'undone';
interface Release {
  version: string;
  title: string;
  state: ReleaseState;
  day: string;
  owner: string;
  reach: [number, number, number, number];
  changes: string[];
}

const RELEASES: Release[] = [
  {version: '4.2', title: 'Shared carts', state: 'rolling', day: 'Today', owner: 'Ines Duarte', reach: [65, 62, 58, 66], changes: ['Add people to a cart from the share sheet', 'Totals update for everyone at once', 'Fix for the double tap on Pay']},
  {version: '4.1.2', title: 'Address lookup fix', state: 'live', day: 'Tue', owner: 'Theo Lindqvist', reach: [100, 100, 100, 100], changes: ['Postcodes with a space are found again']},
  {version: '4.1.1', title: 'New receipt layout', state: 'undone', day: 'Mon', owner: 'Mara Osei', reach: [0, 0, 0, 0], changes: ['Receipts show tax by item', 'Undone after 6 minutes: totals were cut off on small phones']},
  {version: '4.1', title: 'Pay by bank', state: 'live', day: 'Fri', owner: 'Ines Duarte', reach: [100, 100, 100, 100], changes: ['Pay straight from a bank account', 'Refunds go back the same way']},
  {version: '4.0.3', title: 'Faster search', state: 'live', day: 'Wed', owner: 'Jun Park', reach: [100, 100, 100, 100], changes: ['Results appear while you type', 'Recent searches stay on the device']},
];
const STATE_TEXT: Record<ReleaseState, string> = {rolling: 'Rolling out', live: 'Live', undone: 'Undone'};
const STATE_BADGE: Record<ReleaseState, 'warning' | 'success' | 'neutral'> = {rolling: 'warning', live: 'success', undone: 'neutral'};

/** Crash rate, in percent, seen in each of the last twelve releases. */
const CRASHES = [0.3, 0.5, 0.2, 1.4, 0.4, 0.7, 0.3, 2.1, 0.6, 0.4, 0.9, 1.9];

const NOTES = {
  customers: {title: 'Shop together', lines: ['Share your cart and let friends add to it.', 'Everyone sees the same total, right away.', 'Tapping Pay twice no longer charges twice.']},
  team: {title: '4.2 Shared carts', lines: ['Cart sync moves to the new sessions service.', 'Flag shared_carts goes to 100% with the release.', 'Pay button now locks on first press.']},
};
type Audience = keyof typeof NOTES;

const PRICE = 49;
const FREE_PLATFORMS = 1;
const INCLUDED = ['Everyone on your team', 'As many releases as you run', 'Checks, undo, and release notes', 'A year of release history', 'Help from an engineer, same day'];

const QUESTIONS = [
  {id: 'ci', q: 'Do we have to change how we build?', a: 'No. Relay takes over after your build is done. You add one step to the end of the build you have, and Relay collects what it made.'},
  {id: 'stores', q: 'How do you handle app review?', a: 'You send the iOS and Android builds in early, and Relay holds them once they are approved. The lap starts when all four are ready.'},
  {id: 'lag', q: 'What if one platform really has to go alone?', a: 'Take it out of the release with one press. The rest carry on, and the list shows which version each platform is on.'},
  {id: 'undo', q: 'Can you undo an app store release?', a: 'We stop the rollout and turn the new parts off with a flag. People who already have the build go back to the old behavior the next time the app opens.'},
];

const FOOTER = [
  {title: 'Product', links: ['Track', 'Checks', 'Release notes', 'Pricing']},
  {title: 'Help', links: ['Set-up guide', 'API', 'Status', 'Write to us']},
  {title: 'Company', links: ['About', 'Jobs', 'Security', 'Privacy']},
];

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#1C6644, #7DD3A6)',
  '--color-text-accent': 'light-dark(#1A5E3F, #8CDBB1)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06261A)',
  '--color-accent-muted': 'light-dark(rgba(28, 102, 68, 0.1), rgba(125, 211, 166, 0.14))',
  '--color-background-body': 'light-dark(#F3F5F2, #0E1311)',
  '--color-background-surface': 'light-dark(#F3F5F2, #0E1311)',
  '--color-background-card': 'light-dark(#FFFFFF, #171D1A)',
  '--color-text-secondary': 'light-dark(#56615B, #A3AFA8)',
  '--rl-track': 'light-dark(#C5452B, #A33621)',
  '--rl-track-deep': 'light-dark(#B23B23, #8D2D1B)',
  '--rl-field': 'light-dark(#17523A, #113D2B)',
  '--rl-stop': 'light-dark(#C5452B, #F08A70)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  quiet: {color: 'var(--color-text-secondary)'},
  num: {fontVariantNumeric: 'tabular-nums'},
  wrap: {maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},

  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 19, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.03em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  hero: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 400px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 20, alignItems: 'end', paddingBlockStart: {default: 40, [PHONE]: 24}, paddingBlockEnd: {default: 32, [PHONE]: 24}},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 76, [STACK]: 60, [PHONE]: 43}, lineHeight: {default: '74px', [STACK]: '60px', [PHONE]: '43px'}, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.045em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockEnd: 16, fontSize: {default: 18, [PHONE]: 17}, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  cta: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  sent: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontWeight: 600},

  // ---- track ----
  stage: {position: 'relative'},
  svg: {display: 'block', width: '100%', overflow: 'visible'},
  baton: {transitionProperty: 'transform', transitionDuration: {default: '80ms', [REDUCED]: '0ms'}, transitionTimingFunction: 'linear'},
  laneText: {fill: '#FFFFFF', fontSize: 14, fontWeight: 700, fontStyle: 'italic', letterSpacing: '-0.01em'},
  infield: {position: 'absolute', display: 'flex', alignItems: 'center', gap: 48, color: '#FFFFFF', colorScheme: 'dark'},
  desk: {flexGrow: 1, minWidth: 0},
  deskTitle: {margin: 0, color: '#FFFFFF', fontSize: {default: 30, [STACK]: 24, [PHONE]: 21}, lineHeight: {default: '35px', [STACK]: '29px', [PHONE]: '25px'}, fontWeight: 750, letterSpacing: '-0.025em', textWrap: 'balance'},
  deskNote: {margin: 0, marginBlockStart: 6, fontSize: {default: 16, [PHONE]: 14}, lineHeight: {default: '23px', [PHONE]: '20px'}, color: 'rgba(255,255,255,0.8)', maxWidth: 440, textWrap: 'balance'},
  deskActions: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 16},
  lanes: {margin: 0, padding: 0, listStyle: 'none', width: 340, flexShrink: 0},
  lanesBelow: {width: '100%', marginBlockStart: 8},
  lane: {display: 'grid', gridTemplateColumns: '1fr auto 52px', columnGap: 16, alignItems: 'baseline', paddingBlock: 9, borderBlockEndWidth: {default: 1, ':last-child': 0}, borderBlockEndStyle: 'solid', borderBlockEndColor: 'rgba(255,255,255,0.18)'},
  laneBelow: {borderBlockEndColor: 'var(--color-border)'},
  laneName: {fontWeight: 650},
  laneState: {fontSize: 14, color: 'rgba(255,255,255,0.74)'},
  laneStateBelow: {color: 'var(--color-text-secondary)'},
  lanePct: {textAlign: 'end', fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  stopText: {color: '#FFD9A0'},
  stopBelow: {color: 'var(--rl-stop)'},

  // ---- shared section type ----
  section: {paddingBlockStart: {default: 112, [PHONE]: 72}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 44, [PHONE]: 31}, lineHeight: {default: '47px', [PHONE]: '34px'}, fontWeight: 780, letterSpacing: '-0.036em', textWrap: 'balance', maxWidth: 720},
  h3: {margin: 0, color: 'inherit', fontSize: 22, lineHeight: '27px', fontWeight: 720, letterSpacing: '-0.02em', textWrap: 'balance'},
  sub: {margin: 0, marginBlockStart: 12, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 560, textWrap: 'pretty'},

  // ---- releases ----
  board: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 360px', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 28, marginBlockStart: 32},
  filter: {marginBlockEnd: 12},
  row: {
    display: 'grid',
    gridTemplateColumns: {default: '56px minmax(0, 1fr) 148px 104px 48px', [PHONE]: '48px minmax(0, 1fr) auto'},
    columnGap: {default: 16, [PHONE]: 10},
    alignItems: 'center',
    width: '100%',
    minHeight: 60,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  rowOn: {backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-background-card)'}, boxShadow: 'var(--shadow-low)'},
  version: {fontWeight: 750, fontStyle: 'italic', fontVariantNumeric: 'tabular-nums'},
  rowTitle: {fontWeight: 550},
  bars: {display: {default: 'grid', [PHONE]: 'none'}, gap: 3},
  bar: {display: 'block', height: 4, borderRadius: 2, backgroundColor: 'var(--color-border)', overflow: 'hidden'},
  barFill: (width: string) => ({display: 'block', height: '100%', width, backgroundColor: 'var(--rl-track)'}),
  day: {fontSize: 14, color: 'var(--color-text-secondary)', textAlign: 'end', display: {default: 'block', [PHONE]: 'none'}},
  detail: {alignSelf: 'start', padding: 24, borderRadius: 'var(--radius-container)', backgroundColor: 'var(--color-background-card)', boxShadow: 'var(--shadow-low)'},
  bullets: {margin: 0, marginBlock: 16, paddingInlineStart: 18, listStyleType: 'disc', display: 'grid', gap: 6},
  detailFoot: {display: 'flex', justifyContent: 'space-between', gap: 12, paddingBlockStart: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)', fontSize: 14, color: 'var(--color-text-secondary)'},

  // ---- bento ----
  bento: {display: 'grid', gridTemplateColumns: {default: 'repeat(12, minmax(0, 1fr))', [STACK]: 'minmax(0, 1fr)'}, gap: 16, marginBlockStart: 36},
  tile: {display: 'flex', flexDirection: 'column', minWidth: 0, padding: {default: 28, [PHONE]: 20}, borderRadius: 20, backgroundColor: 'var(--color-background-card)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  wide: {gridColumn: {default: 'span 7', [STACK]: 'auto'}},
  narrow: {gridColumn: {default: 'span 5', [STACK]: 'auto'}},
  full: {gridColumn: {default: '1 / -1', [STACK]: 'auto'}},
  tileNote: {margin: 0, marginBlockStart: 6, fontSize: 16, lineHeight: '24px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  chart: {display: 'block', width: '100%', height: 212, marginBlock: 24, overflow: 'visible'},
  notes: {marginBlockStart: 'auto', paddingBlockStart: 24},
  notesCard: {marginBlockStart: 14, padding: 20, borderRadius: 14, backgroundColor: 'var(--color-background-muted)', minHeight: 176},
  notesTitle: {fontSize: 19, fontWeight: 720, letterSpacing: '-0.015em'},
  undo: {position: 'relative', overflow: 'hidden', flexDirection: {default: 'row', [STACK]: 'column'}, alignItems: {default: 'center', [STACK]: 'flex-start'}, justifyContent: 'space-between', gap: 28, backgroundColor: 'var(--rl-track)', borderColor: 'transparent', color: '#FFFFFF', colorScheme: 'dark', minHeight: 220},
  undoBig: {fontSize: {default: 124, [PHONE]: 84}, lineHeight: 1, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums', paddingInlineEnd: {default: 24, [PHONE]: 0}, zIndex: 1},
  undoText: {position: 'relative', zIndex: 1, maxWidth: 460},
  undoLines: {position: 'absolute', insetBlock: 0, insetInlineEnd: 0, height: '100%', width: {default: '52%', [STACK]: '40%'}},

  // ---- price ----
  price: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 36, alignItems: 'start'},
  amount: {display: 'flex', alignItems: 'baseline', gap: 12, marginBlockStart: 28, fontSize: {default: 112, [PHONE]: 80}, lineHeight: 1, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.055em', fontVariantNumeric: 'tabular-nums'},
  per: {fontSize: 17, lineHeight: '24px', fontWeight: 450, fontStyle: 'normal', letterSpacing: 0, color: 'var(--color-text-secondary)'},
  calc: {padding: {default: 28, [PHONE]: 20}, borderRadius: 20, backgroundColor: 'var(--color-background-card)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)'},
  calcHead: {display: 'flex', justifyContent: 'space-between', gap: 12, fontWeight: 600, marginBlockEnd: 4},
  included: {margin: 0, marginBlock: 24, padding: 0, listStyle: 'none', display: 'grid', gap: 10},
  tick: {display: 'flex', alignItems: 'center', gap: 10},

  faq: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 80, rowGap: 24},
  question: {display: 'block', paddingBlock: 6, fontSize: 17, fontWeight: 600, textAlign: 'start'},
  answer: {margin: 0, fontSize: 16, lineHeight: '25px', paddingBlockEnd: 12, maxWidth: 620, color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- footer ----
  footer: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 120, [PHONE]: 80}, backgroundColor: 'var(--rl-field)', color: '#FFFFFF', colorScheme: 'dark'},
  footerIn: {position: 'relative', display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) repeat(3, 140px)', [STACK]: 'repeat(3, minmax(0, 1fr))'}, columnGap: {default: 32, [PHONE]: 12}, rowGap: 32, paddingBlockStart: 72, paddingBlockEnd: {default: 168, [PHONE]: 132}},
  footLead: {margin: 0, color: '#FFFFFF', fontSize: {default: 34, [PHONE]: 28}, lineHeight: 1.1, fontWeight: 800, fontStyle: 'italic', letterSpacing: '-0.035em', maxWidth: 380, gridColumn: {default: 'auto', [STACK]: '1 / -1'}},
  footHead: {fontWeight: 650, marginBlockEnd: 8},
  footLink: {display: 'block', paddingBlock: 4, color: {default: 'rgba(255,255,255,0.78)', ':hover': '#FFFFFF'}, textDecorationLine: 'none'},
  footLanes: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, width: '100%', height: 104},
});

// ============= TRACK GEOMETRY =============

interface LapShape {
  d: string;
  at: (t: number) => {x: number; y: number; angle: number};
}

/** One lap, run the way real tracks are run, from a line on the bottom straight. */
function lap(w: number, h: number, corner: number, inset: number, startX: number): LapShape {
  const r = corner - inset;
  const left = inset;
  const right = w - inset;
  const top = inset;
  const bottom = h - inset;
  const flat = w - 2 * corner;
  const tall = h - 2 * corner;
  const quarter = (Math.PI * r) / 2;
  const first = w - corner - startX;
  const parts = [first, quarter, tall, quarter, flat, quarter, tall, quarter, flat - first];
  const total = parts.reduce((sum, part) => sum + part, 0);
  const arc = (cx: number, cy: number, from: number, k: number) => {
    const a = from - (k * Math.PI) / 2;
    return {x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), angle: (a * 180) / Math.PI - 90};
  };
  const at = (t: number) => {
    let left_ = Math.min(0.9999, Math.max(0, t)) * total;
    let i = 0;
    while (i < parts.length - 1 && left_ > parts[i]) left_ -= parts[i++];
    const k = parts[i] === 0 ? 0 : left_ / parts[i];
    switch (i) {
      case 0: return {x: startX + left_, y: bottom, angle: 0};
      case 1: return arc(w - corner, h - corner, Math.PI / 2, k);
      case 2: return {x: right, y: h - corner - left_, angle: -90};
      case 3: return arc(w - corner, corner, 0, k);
      case 4: return {x: w - corner - left_, y: top, angle: 180};
      case 5: return arc(corner, corner, -Math.PI / 2, k);
      case 6: return {x: left, y: corner + left_, angle: 90};
      case 7: return arc(corner, h - corner, Math.PI, k);
      default: return {x: corner + left_, y: bottom, angle: 0};
    }
  };
  const d = \`M\${startX} \${bottom}H\${w - corner}A\${r} \${r} 0 0 0 \${right} \${h - corner}V\${corner}A\${r} \${r} 0 0 0 \${w - corner} \${top}H\${corner}A\${r} \${r} 0 0 0 \${left} \${corner}V\${h - corner}A\${r} \${r} 0 0 0 \${corner} \${bottom}Z\`;
  return {d, at};
}

function useWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(node);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

// ============= PIECES =============

function RelayMark() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden>
      <g transform="skewX(-14)">
        <rect x="6" y="1" width="21" height="4" rx="2" fill="var(--rl-track)" />
        <rect x="6" y="8" width="15" height="4" rx="2" fill="currentColor" />
        <rect x="6" y="15" width="21" height="4" rx="2" fill="var(--rl-track)" />
      </g>
    </svg>
  );
}

function SignUp({label}: {label: string}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const submit = () => {
    if (!/^\\S+@\\S+\\.\\S+$/.test(email.trim())) {
      setError(email.trim() === '' ? 'Enter your work email' : 'That address is missing something');
      return;
    }
    setSentTo(email.trim());
  };
  if (sentTo) {
    return (
      <div role="status" {...stylex.props(s.sent)}>
        <Icon icon={CheckIcon} size="sm" color="accent" />
        <span {...stylex.props(s.grow)}>We sent a link to {sentTo}</span>
        <Button variant="ghost" label="Change" onClick={() => setSentTo('')} />
      </div>
    );
  }
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        submit();
      }}
      {...stylex.props(s.form)}>
      <div {...stylex.props(s.grow)}>
        <TextInput
          type="email"
          label={label}
          isLabelHidden
          placeholder="you@company.com"
          value={email}
          onChange={value => {
            setEmail(value);
            setError('');
          }}
          status={error ? {type: 'error', message: error} : undefined}
          controlStyle={{height: 44, fontSize: 16}}
          width="100%"
        />
      </div>
      <Button type="submit" variant="primary" label="Start free" xstyle={s.cta} />
    </form>
  );
}

type Phase = 'held' | 'running' | 'back' | 'ready' | 'done';

const DESK: Record<Phase, {title: string; note: string}> = {
  held: {title: 'Android stopped at 58%. The others are waiting.', note: 'Crashes rose to 1.9% and your limit is 1%. Ines has been told.'},
  running: {title: 'Release 4.2 is on its way', note: 'No platform runs more than a few percent ahead of the slowest one.'},
  back: {title: 'Undoing 4.2 everywhere', note: 'All four go back to 4.1.2 together.'},
  ready: {title: 'Release 4.2 is ready', note: 'All four builds are approved. Everyone is still on 4.1.2.'},
  done: {title: '4.2 is live on all four', note: 'Same version, same day. The release notes went out as it finished.'},
};

function Track() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref, 1248);
  const [phase, setPhase] = useState<Phase>('held');
  const [isFixed, setFixed] = useState(false);
  const [run, setRun] = useState<number[]>(LANES.map(lane => lane.held));

  useEffect(() => {
    if (phase !== 'running' && phase !== 'back') return;
    const timer = setInterval(() => {
      setRun(now => {
        if (phase === 'back') return now.map(value => Math.max(0, value - 3));
        if (isStill) return now.map((_, i) => (isFixed ? 100 : LANES[i].held));
        const slowest = Math.min(...now);
        return now.map((value, i) => (value >= slowest + LEAD ? value : Math.min(100, value + LANES[i].speed)));
      });
    }, 60);
    return () => clearInterval(timer);
  }, [phase, isFixed, isStill]);

  useEffect(() => {
    if (phase === 'running' && !isFixed && run[ANDROID] >= TRIP_AT) setPhase('held');
    if (phase === 'running' && run.every(value => value >= 100)) setPhase('done');
    if (phase === 'back' && run.every(value => value <= 0)) setPhase('ready');
  }, [phase, run, isFixed]);

  // Below this the infield cannot hold both the message and the lanes list.
  const isSnug = width < 1180;
  const laneW = isPhone ? 19 : isSnug ? 26 : 32;
  const height = isPhone ? 440 : isSnug ? 420 : 484;
  const corner = isPhone ? 118 : isSnug ? 168 : height / 2;
  const startX = corner + (isPhone ? 4 : 28);
  const band = laneW * LANES.length;
  const shapes = LANES.map((_, i) => lap(width, height, corner, laneW * (i + 0.5), startX));
  const edges = Array.from({length: LANES.length + 1}, (_, i) => lap(width, height, corner, laneW * i, startX));
  const marks = [0.25, 0.5, 0.75];
  const desk = DESK[phase];

  const stateOf = (i: number) => {
    if (phase === 'held') return i === ANDROID ? 'Stopped' : 'Waiting';
    if (phase === 'back') return 'Going back';
    if (run[i] >= 100) return 'Live';
    return phase === 'ready' ? 'Ready' : 'Rolling out';
  };
  const list = (
    <ul aria-label="Platforms" {...stylex.props(s.lanes, isSnug && s.lanesBelow)}>
      {LANES.map((lane, i) => {
        const isStop = phase === 'held' && i === ANDROID;
        return (
          <li key={lane.id} {...stylex.props(s.lane, isSnug && s.laneBelow)}>
            <span {...stylex.props(s.laneName)}>{lane.name}</span>
            <span {...stylex.props(s.laneState, isSnug && s.laneStateBelow, isStop && s.stopText, isStop && isSnug && s.stopBelow)}>{stateOf(i)}</span>
            <span {...stylex.props(s.lanePct)}>{Math.round(run[i])}%</span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div>
      <div ref={ref} {...stylex.props(s.stage)}>
        <svg height={height} viewBox={\`0 0 \${width} \${height}\`} role="img" aria-label={\`Rollout track. \${LANES.map((lane, i) => \`\${lane.name} \${Math.round(run[i])}%\`).join(', ')}\`} {...stylex.props(s.svg)}>
          <path d={edges[0].d} fill="var(--rl-track)" />
          {shapes.map((shape, i) => (
            <path key={LANES[i].id} d={shape.d} fill="none" stroke="var(--rl-track-deep)" strokeWidth={laneW} opacity={i % 2 ? 0.7 : 0} />
          ))}
          {shapes.map((shape, i) => (
            <path key={LANES[i].id} d={shape.d} fill="none" stroke="#FFFFFF" strokeOpacity={0.24} strokeWidth={laneW - 2} pathLength={100} strokeDasharray={\`\${run[i]} 200\`} visibility={run[i] > 0.5 ? undefined : 'hidden'} />
          ))}
          <path d={edges[LANES.length].d} fill="var(--rl-field)" />
          {edges.map((edge, i) => (
            <path key={i} d={edge.d} fill="none" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={isPhone ? 1.25 : 2} />
          ))}
          {marks.map(mark =>
            shapes.map((shape, i) => {
              const p = shape.at(mark);
              return <rect key={\`\${mark}-\${LANES[i].id}\`} x={-1} y={-laneW / 2} width={2} height={laneW} fill="#FFFFFF" fillOpacity={0.6} transform={\`translate(\${p.x} \${p.y}) rotate(\${p.angle})\`} />;
            }),
          )}
          <rect x={startX - 3} y={height - band} width={6} height={band} fill="#FFFFFF" />
          {!isPhone &&
            LANES.map((lane, i) => (
              <text key={lane.id} x={startX + 14} y={height - laneW * (i + 0.5) + 5} {...stylex.props(s.laneText)}>
                {lane.name}
              </text>
            ))}
          {shapes.map((shape, i) => {
            const p = shape.at(run[i] / 100);
            const isStop = phase === 'held' && i === ANDROID;
            const size = isPhone ? {w: 26, h: 9} : {w: 46, h: 14};
            if (run[i] < 0.5) return null;
            return (
              <g key={LANES[i].id} transform={\`translate(\${p.x} \${p.y}) rotate(\${p.angle})\`}>
                <rect x={-size.w / 2} y={-size.h / 2} width={size.w} height={size.h} rx={size.h / 2} fill={isStop ? '#FFC24B' : '#FFFFFF'} />
                <rect x={size.w / 2 - size.h * 1.25} y={-size.h / 2} width={size.h * 0.5} height={size.h} fill="var(--rl-field)" />
              </g>
            );
          })}
        </svg>
        <div style={{insetBlock: band + (isPhone ? 14 : 20), insetInline: band + (isPhone ? 18 : isSnug ? 60 : 96)}} {...stylex.props(s.infield)}>
          <div {...stylex.props(s.desk)}>
            <p role="status" {...stylex.props(s.deskTitle)}>
              {desk.title}
            </p>
            <p {...stylex.props(s.deskNote)}>{desk.note}</p>
            <div style={{'--color-accent': '#FFFFFF', '--color-on-accent': '#123F2C'} as CSSProperties} {...stylex.props(s.deskActions)}>
              {phase === 'held' && (
                <Button
                  size="lg"
                  variant="primary"
                  label="Ship the fix"
                  onClick={() => {
                    setFixed(true);
                    setPhase('running');
                  }}
                />
              )}
              {(phase === 'held' || phase === 'running') && <Button size="lg" label="Undo everywhere" onClick={() => setPhase('back')} />}
              {(phase === 'ready' || phase === 'done') && (
                <Button
                  size="lg"
                  variant="primary"
                  label={phase === 'done' ? 'Run it again' : 'Start the release'}
                  onClick={() => {
                    setFixed(false);
                    setRun([0, 0, 0, 0]);
                    setPhase('running');
                  }}
                />
              )}
            </div>
          </div>
          {!isSnug && list}
        </div>
      </div>
      {isSnug && list}
    </div>
  );
}

function Releases() {
  const [filter, setFilter] = useState<'all' | ReleaseState>('all');
  const [picked, setPicked] = useState(RELEASES[0].version);
  const rows = RELEASES.filter(release => filter === 'all' || release.state === filter);
  const open = rows.find(release => release.version === picked) ?? rows[0];
  return (
    <div {...stylex.props(s.board)}>
      <div>
        <div {...stylex.props(s.filter)}>
          <SegmentedControl label="Show releases" value={filter} onChange={value => setFilter(value as 'all' | ReleaseState)}>
            <SegmentedControlItem value="all" label="All" />
            <SegmentedControlItem value="rolling" label="Rolling out" />
            <SegmentedControlItem value="live" label="Live" />
            <SegmentedControlItem value="undone" label="Undone" />
          </SegmentedControl>
        </div>
        {rows.map(release => {
          const isOpen = release.version === open.version;
          return (
            <button key={release.version} type="button" aria-pressed={isOpen} onClick={() => setPicked(release.version)} {...stylex.props(s.row, isOpen && s.rowOn)}>
              <span {...stylex.props(s.version)}>{release.version}</span>
              <span {...stylex.props(s.rowTitle)}>{release.title}</span>
              <span aria-hidden {...stylex.props(s.bars)}>
                {release.reach.map((value, i) => {
                  const fill = \`\${value}%\`;
                  return (
                    <span key={LANES[i].id} {...stylex.props(s.bar)}>
                      <span {...stylex.props(s.barFill(fill))} />
                    </span>
                  );
                })}
              </span>
              <span>
                <Badge variant={STATE_BADGE[release.state]} label={STATE_TEXT[release.state]} />
              </span>
              <span {...stylex.props(s.day)}>{release.day}</span>
            </button>
          );
        })}
      </div>
      <aside aria-label={\`Release \${open.version}\`} {...stylex.props(s.detail)}>
        <h3 {...stylex.props(s.h3)}>
          {open.version} {open.title}
        </h3>
        <ul {...stylex.props(s.bullets)}>
          {open.changes.map(change => (
            <li key={change}>{change}</li>
          ))}
        </ul>
        <div {...stylex.props(s.detailFoot)}>
          <span>Led by {open.owner}</span>
          <span>{open.day}</span>
        </div>
      </aside>
    </div>
  );
}

function ChecksTile() {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref, 640);
  const [limit, setLimit] = useState(1);
  const stopped = CRASHES.filter(rate => rate > limit).length;
  const top = 2.4;
  const h = 212;
  const y = (rate: number) => h - (rate / top) * h;
  const step = width / CRASHES.length;
  return (
    <div {...stylex.props(s.tile, s.wide)}>
      <h3 {...stylex.props(s.h3)}>You decide what stops a release</h3>
      <p {...stylex.props(s.tileNote)}>
        With a limit of {limit.toFixed(1)}%, {stopped === 0 ? 'none' : stopped} of these twelve releases would have stopped.
      </p>
      <div ref={ref}>
        <svg viewBox={\`0 0 \${width} \${h}\`} role="img" aria-label={\`Crash rate in twelve releases, \${stopped} above the limit\`} {...stylex.props(s.chart)}>
          {CRASHES.map((rate, i) => {
            const isOver = rate > limit;
            const x = step * (i + 0.5);
            return (
              <g key={i} stroke={isOver ? 'var(--rl-stop)' : 'var(--color-accent)'} fill={isOver ? 'var(--rl-stop)' : 'var(--color-accent)'}>
                <line x1={x} x2={x} y1={h} y2={y(rate)} strokeWidth={2} strokeOpacity={0.35} />
                <circle cx={x} cy={y(rate)} r={isOver ? 7 : 5} stroke="none" />
              </g>
            );
          })}
          <line x1={0} x2={width} y1={h} y2={h} stroke="var(--color-border-emphasized)" />
          <line x1={0} x2={width} y1={y(limit)} y2={y(limit)} stroke="var(--color-text-primary)" strokeWidth={1.5} strokeDasharray="5 5" />
        </svg>
      </div>
      <Slider label="Crash limit" isLabelHidden valueDisplay="none" min={0.2} max={2.2} step={0.1} value={limit} onChange={setLimit} formatValue={value => \`\${value.toFixed(1)}% of sessions\`} />
    </div>
  );
}

function NotesTile() {
  const [audience, setAudience] = useState<Audience>('customers');
  const note = NOTES[audience];
  return (
    <div {...stylex.props(s.tile, s.narrow)}>
      <h3 {...stylex.props(s.h3)}>Release notes, written for who reads them</h3>
      <p {...stylex.props(s.tileNote)}>Relay drafts both from your changes. You edit, then they go out when the lap ends.</p>
      <div {...stylex.props(s.notes)}>
        <SegmentedControl label="Written for" layout="fill" value={audience} onChange={value => setAudience(value as Audience)}>
          <SegmentedControlItem value="customers" label="Customers" />
          <SegmentedControlItem value="team" label="Your team" />
        </SegmentedControl>
        <div {...stylex.props(s.notesCard)}>
          <div {...stylex.props(s.notesTitle)}>{note.title}</div>
          <ul {...stylex.props(s.bullets)}>
            {note.lines.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function UndoTile() {
  return (
    <div {...stylex.props(s.tile, s.full, s.undo)}>
      <svg viewBox="0 0 620 240" preserveAspectRatio="xMinYMid slice" aria-hidden {...stylex.props(s.undoLines)}>
        {[0, 1, 2, 3, 4].map(i => (
          <path key={i} d={\`M\${40 + i * 34} -10A\${620 - i * 34} \${620 - i * 34} 0 0 0 \${290 + i * 26} 400\`} fill="none" stroke="#FFFFFF" strokeOpacity={0.34} strokeWidth={2} />
        ))}
      </svg>
      <div {...stylex.props(s.undoText)}>
        <h3 {...stylex.props(s.h3)}>One button takes all four back</h3>
        <p style={{color: 'rgba(255,255,255,0.86)'}} {...stylex.props(s.tileNote)}>
          Flags, web, API, and both stores return to the last version together, so nobody is left on half a feature.
        </p>
      </div>
      <div {...stylex.props(s.undoBig)}>40 s</div>
    </div>
  );
}

function Price() {
  const [platforms, setPlatforms] = useState(4);
  const [billing, setBilling] = useState('yearly');
  const each = billing === 'yearly' ? PRICE * 0.8 : PRICE;
  const total = Math.round((platforms - FREE_PLATFORMS) * each);
  return (
    <div {...stylex.props(s.price)}>
      <div>
        <h2 {...stylex.props(s.h2)}>Pay by the lane</h2>
        <p {...stylex.props(s.sub)}>Your first platform is free. Each one after that is \${PRICE} a month, and everyone you work with is included.</p>
        <div aria-live="polite" {...stylex.props(s.amount)}>
          \${total}
          <span {...stylex.props(s.per)}>a month{billing === 'yearly' && total > 0 ? ', paid yearly' : ''}</span>
        </div>
      </div>
      <div {...stylex.props(s.calc)}>
        <div {...stylex.props(s.calcHead)}>
          <span>Platforms you ship to</span>
          <span {...stylex.props(s.num)}>{platforms}</span>
        </div>
        <Slider label="Platforms you ship to" isLabelHidden valueDisplay="none" min={1} max={10} value={platforms} onChange={setPlatforms} formatValue={value => \`\${value} platforms\`} />
        <ul {...stylex.props(s.included)}>
          {INCLUDED.map(item => (
            <li key={item} {...stylex.props(s.tick)}>
              <Icon icon={CheckIcon} size="sm" color="accent" />
              {item}
            </li>
          ))}
        </ul>
        <SegmentedControl label="Billing" layout="fill" value={billing} onChange={setBilling}>
          <SegmentedControlItem value="monthly" label="Monthly" />
          <SegmentedControlItem value="yearly" label="Yearly, save 20%" />
        </SegmentedControl>
      </div>
    </div>
  );
}

// ============= PAGE =============

export default function SaasLandingPage() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const topRef = useRef<HTMLElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const priceRef = useRef<HTMLElement>(null);
  const askRef = useRef<HTMLElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'How it works', onClick: () => go(howRef)},
    {label: 'Pricing', onClick: () => go(priceRef)},
    {label: 'Questions', onClick: () => go(askRef)},
  ];

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <RelayMark />
                Relay
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Start free" onClick={() => go(topRef)} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <section ref={topRef} {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.hero)}>
                  <h1 {...stylex.props(s.headline)}>Every platform crosses the line together</h1>
                  <div>
                    <p {...stylex.props(s.lede)}>Relay runs one release across web, iOS, Android, and your API. If one falls behind, the rest wait.</p>
                    <SignUp label="Work email" />
                  </div>
                </div>
                <Track />
              </section>

              <section ref={howRef} {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Nobody has to ask what is live</h2>
                <p {...stylex.props(s.sub)}>Every release is one row, with all four platforms on it. Open one to see what changed and who led it.</p>
                <Releases />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Set your limits once and let the lap run</h2>
                <div {...stylex.props(s.bento)}>
                  <ChecksTile />
                  <NotesTile />
                  <UndoTile />
                </div>
              </section>

              <section ref={priceRef} {...stylex.props(s.wrap, s.section)}>
                <Price />
              </section>

              <section ref={askRef} {...stylex.props(s.wrap, s.section, s.faq)}>
                <h2 {...stylex.props(s.h2)}>Before you switch</h2>
                <CollapsibleGroup type="multiple" defaultValue={['ci']} hasDividers density="spacious">
                  {QUESTIONS.map(({id, q, a}) => (
                    <Collapsible key={id} value={id} trigger={<span {...stylex.props(s.question)}>{q}</span>}>
                      <p {...stylex.props(s.answer)}>{a}</p>
                    </Collapsible>
                  ))}
                </CollapsibleGroup>
              </section>
            </main>

            <footer {...stylex.props(s.footer)}>
              <svg viewBox="0 0 1440 104" preserveAspectRatio="none" aria-hidden {...stylex.props(s.footLanes)}>
                <rect width="1440" height="104" fill="var(--rl-track)" />
                {[1, 27, 53, 79].map(y => (
                  <line key={y} x1="0" x2="1440" y1={y} y2={y} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth="2" vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
              <div {...stylex.props(s.wrap, s.footerIn)}>
                <p {...stylex.props(s.footLead)}>Ship it once. Ship it everywhere.</p>
                {FOOTER.map(column => (
                  <nav key={column.title} aria-label={column.title}>
                    <div {...stylex.props(s.footHead)}>{column.title}</div>
                    {column.links.map(link => (
                      <a key={link} href="#saas-landing-page" {...stylex.props(s.footLink)}>
                        {link}
                      </a>
                    ))}
                  </nav>
                ))}
              </div>
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};