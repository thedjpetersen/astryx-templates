var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Chat with Artifact — a conversation beside the file it is writing ("Quarry").
 *
 * Frame: conversation panel (420px) | artifact sheet (file bar, version rail,
 * then Preview, Code or Changes). The preview is not a picture: each version
 * scores the same twelve accounts with its own formula, so stepping through
 * versions moves the dots and re-ranks the table.
 *
 * Responsive contract:
 * - >=1100px: conversation and artifact sit side by side.
 * - 900-1099px: the conversation narrows to 340px.
 * - <900px: one pane at a time. A Chat / Artifact switch sits in the top bar,
 *   and opening a version from the chat jumps to the artifact.
 * - <640px: the ranking drops its activity and ticket columns (both remain in
 *   the expanded row), and the version rail shows one caption.
 *
 * Container policy: the artifact is the only raised sheet. Messages are plain
 * text; only the user's turns and version links carry a fill.
 *
 * Fixture policy: fixed activity counts for the 13 weeks ending Jul 1 2026.
 * Scores and diffs are computed from those counts and the SQL text.
 */

import {Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useClipboard, useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  TriangleAlertIcon,
  UnfoldVerticalIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Tier = 'enterprise' | 'growth' | 'starter';

interface Account {
  id: string;
  name: string;
  code: string;
  tier: Tier;
  /** Product events per week, oldest first, 13 weeks ending Jul 1. */
  weeks: number[];
  tickets: number;
}

const ACCOUNTS: Account[] = [
  {id: 'halden', name: 'Halden Systems', code: 'HS', tier: 'enterprise', weeks: [96, 88, 74, 60, 41, 38, 22, 16, 12, 8, 5, 4, 2], tickets: 6},
  {id: 'larkspur', name: 'Larkspur Health', code: 'LH', tier: 'enterprise', weeks: [190, 184, 176, 160, 148, 130, 118, 96, 82, 70, 54, 41, 33], tickets: 4},
  {id: 'fenwick', name: 'Fenwick Freight', code: 'FF', tier: 'growth', weeks: [214, 220, 208, 226, 231, 219, 224, 236, 212, 38, 24, 31, 35], tickets: 1},
  {id: 'pinegrove', name: 'Pinegrove Schools', code: 'PS', tier: 'starter', weeks: [168, 172, 160, 171, 158, 149, 122, 90, 48, 21, 14, 9, 11], tickets: 1},
  {id: 'tidewater', name: 'Tidewater Labs', code: 'TL', tier: 'starter', weeks: [44, 39, 41, 46, 38, 42, 40, 43, 37, 41, 39, 44, 40], tickets: 0},
  {id: 'junipero', name: 'Junipero Foods', code: 'JF', tier: 'growth', weeks: [92, 101, 87, 95, 88, 104, 90, 84, 97, 93, 86, 91, 89], tickets: 5},
  {id: 'ostrava', name: 'Ostrava Rail', code: 'OR', tier: 'enterprise', weeks: [118, 124, 121, 116, 129, 122, 119, 125, 120, 117, 123, 121, 126], tickets: 2},
  {id: 'saltmarsh', name: 'Saltmarsh Media', code: 'SM', tier: 'starter', weeks: [31, 38, 44, 52, 57, 60, 66, 71, 74, 80, 83, 88, 94], tickets: 3},
  {id: 'bexley', name: 'Bexley Optics', code: 'BO', tier: 'growth', weeks: [140, 133, 138, 129, 131, 126, 122, 118, 121, 114, 109, 112, 104], tickets: 2},
  {id: 'nettle', name: 'Nettle & Rye', code: 'NR', tier: 'starter', weeks: [148, 151, 139, 144, 152, 160, 147, 155, 158, 149, 154, 161, 157], tickets: 0},
  {id: 'marlowe', name: 'Marlowe Press', code: 'MP', tier: 'growth', weeks: [120, 128, 137, 142, 150, 157, 163, 170, 174, 181, 188, 192, 197], tickets: 0},
  {id: 'corvid', name: 'Corvid Robotics', code: 'CR', tier: 'enterprise', weeks: [236, 241, 239, 247, 244, 238, 250, 246, 243, 251, 248, 253, 249], tickets: 1},
];

const TIER_WEIGHT: Record<Tier, number> = {enterprise: 1.25, growth: 1, starter: 0.8};
const TIER_LABEL: Record<Tier, string> = {enterprise: 'Enterprise', growth: 'Growth', starter: 'Starter'};

type VersionId = 'v1' | 'v2' | 'v3' | 'v4';

const HEAD_90 = \`WITH weekly AS (
  SELECT
    account_id,
    DATE_TRUNC('week', event_at) AS week_start,
    COUNT(*) AS events
  FROM product_events
  WHERE event_at >= DATE '2026-04-02'
  GROUP BY 1, 2
),
decayed AS (
  SELECT
    account_id,
    SUM(events * POWER(0.85,
      DATE_DIFF('week', week_start, DATE '2026-07-01'))) AS weighted_events
  FROM weekly
  GROUP BY 1
)\`;

const TICKETS = \`,
tickets AS (
  SELECT
    account_id,
    COUNT(*) FILTER (WHERE status = 'open') AS open_tickets
  FROM support_tickets
  GROUP BY 1
)\`;

const VERSIONS: Record<VersionId, {label: string; time: string; took: string; code: string}> = {
  v1: {
    label: '30-day baseline',
    time: '2:02 PM',
    took: '1.8s',
    code: \`-- churn_risk_scores.sql
WITH activity AS (
  SELECT
    account_id,
    COUNT(*) AS events_30d
  FROM product_events
  WHERE event_at >= DATE '2026-06-03'
  GROUP BY 1
)
SELECT
  a.account_id,
  acc.plan_tier,
  a.events_30d,
  ROUND(1.0 - LEAST(a.events_30d / 500.0, 1.0), 3) AS churn_risk
FROM activity a
JOIN accounts acc
  ON acc.id = a.account_id
ORDER BY churn_risk DESC;\`,
  },
  v2: {
    label: '90 days with decay',
    time: '2:09 PM',
    took: '2.4s',
    code: \`-- churn_risk_scores.sql
\${HEAD_90}
SELECT
  d.account_id,
  acc.plan_tier,
  ROUND(d.weighted_events, 1) AS weighted_events,
  ROUND(1.0 - LEAST(d.weighted_events / 1200.0, 1.0), 3) AS churn_risk
FROM decayed d
JOIN accounts acc
  ON acc.id = d.account_id
ORDER BY churn_risk DESC;\`,
  },
  v3: {
    label: 'Plan weights and tickets',
    time: '2:17 PM',
    took: '2.1s',
    code: \`-- churn_risk_scores.sql
\${HEAD_90}\${TICKETS}
SELECT
  d.account_id,
  acc.plan_tier,
  ROUND(d.weighted_events, 1) AS weighted_events,
  COALESCE(t.open_tickets, 0) AS open_tickets,
  ROUND(
    (1.0 - LEAST(d.weighted_events / 1200.0, 1.0))
      * CASE acc.plan_tier
          WHEN 'enterprise' THEN 1.25
          WHEN 'growth' THEN 1.0
          ELSE 0.8
        END
      + LEAST(COALESCE(t.open_tickets, 0) * 0.03, 0.15),
    3) AS churn_risk
FROM decayed d
JOIN accounts acc
  ON acc.id = d.account_id
LEFT JOIN tickets t
  ON t.account_id = d.account_id
ORDER BY churn_risk DESC;\`,
  },
  v4: {
    label: 'Scores capped at 1.0',
    time: '2:21 PM',
    took: '1.2s',
    code: \`-- churn_risk_scores.sql
\${HEAD_90}\${TICKETS}
SELECT
  d.account_id,
  acc.plan_tier,
  ROUND(d.weighted_events, 1) AS weighted_events,
  COALESCE(t.open_tickets, 0) AS open_tickets,
  LEAST(1.0, ROUND(
    (1.0 - LEAST(d.weighted_events / 1200.0, 1.0))
      * CASE acc.plan_tier
          WHEN 'enterprise' THEN 1.25
          WHEN 'growth' THEN 1.0
          ELSE 0.8
        END
      + LEAST(COALESCE(t.open_tickets, 0) * 0.03, 0.15),
    3)) AS churn_risk
FROM decayed d
JOIN accounts acc
  ON acc.id = d.account_id
LEFT JOIN tickets t
  ON t.account_id = d.account_id
ORDER BY churn_risk DESC;\`,
  },
};
const ORDER: VersionId[] = ['v1', 'v2', 'v3', 'v4'];
const before = (id: VersionId): VersionId | undefined => ORDER[ORDER.indexOf(id) - 1];

interface Turn {
  id: string;
  from: 'you' | 'quarry';
  text: string;
  version?: VersionId;
  line?: number;
}

const OPENING: Turn[] = [
  {id: 't1', from: 'you', text: 'Write a query that scores every account for churn risk from product activity. We are on Trino, and events live in product_events.'},
  {id: 't2', from: 'quarry', text: 'Here is a first version. It counts events over the last 30 days and treats 500 as healthy, so an account with no activity scores 1.0.', version: 'v1'},
  {id: 't3', from: 'you', text: '30 days is too twitchy. Fenwick looks churned after one quiet month. Can we use 90 days but still favor recent weeks?'},
  {id: 't4', from: 'quarry', text: 'Each week now counts 15% less than the one after it, across 90 days. Fenwick falls from third place to eighth, and Tidewater, quiet all quarter, rises to second.', version: 'v2'},
  {id: 't5', from: 'you', text: 'Better. Enterprise accounts deserve extra caution, and open tickets should push the score up a bit.'},
  {id: 't6', from: 'quarry', text: 'Enterprise scores are multiplied by 1.25 and starter by 0.8. Each open ticket adds 0.03, up to 0.15. One side effect: Halden Systems now lands above 1.0.', version: 'v3'},
];

const CAP_PROMPT = 'Cap the score at 1.0';
const EXPLAIN_PROMPT = 'Why is Halden on top?';

// ============= SCORING =============

const DECAY = 0.85;

/** The arithmetic each version's SQL performs, kept in parts for the breakdown. */
function scoreOf(account: Account, version: VersionId) {
  if (version === 'v1') {
    const events = account.weeks.slice(-4).reduce((sum, n) => sum + n, 0);
    const base = 1 - Math.min(events / 500, 1);
    return {events, base, weight: 1, extra: 0, total: base};
  }
  const events = account.weeks.reduce((sum, n, i) => sum + n * DECAY ** (account.weeks.length - 1 - i), 0);
  const base = 1 - Math.min(events / 1200, 1);
  if (version === 'v2') {
    return {events, base, weight: 1, extra: 0, total: base};
  }
  const weight = TIER_WEIGHT[account.tier];
  const extra = Math.min(account.tickets * 0.03, 0.15);
  const raw = base * weight + extra;
  return {events, base, weight, extra, total: version === 'v4' ? Math.min(raw, 1) : raw};
}

function rank(version: VersionId) {
  return ACCOUNTS.map(account => ({account, score: scoreOf(account, version)})).sort((a, b) => b.score.total - a.score.total);
}

type DiffLine = {kind: 'same' | 'add' | 'cut'; text: string; oldNo?: number; newNo?: number};

/** Longest-common-subsequence line diff; the files are under 60 lines. */
function diffLines(a: string, b: string): DiffLine[] {
  const x = a === '' ? [] : a.split('\\n');
  const y = b.split('\\n');
  const table = Array.from({length: x.length + 1}, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      out.push({kind: 'same', text: x[i], oldNo: ++i, newNo: ++j});
    } else if (i < x.length && (j >= y.length || table[i + 1][j] >= table[i][j + 1])) {
      out.push({kind: 'cut', text: x[i], oldNo: ++i});
    } else {
      out.push({kind: 'add', text: y[j], newNo: ++j});
    }
  }
  return out;
}

const DIFFS = Object.fromEntries(
  ORDER.map(id => {
    const prior = before(id);
    return [id, diffLines(prior ? VERSIONS[prior].code : '', VERSIONS[id].code)];
  }),
) as Record<VersionId, DiffLine[]>;
const countOf = (id: VersionId, kind: DiffLine['kind']) => DIFFS[id].filter(line => line.kind === kind).length;

// ============= STYLES =============

const PHONE = '@media (max-width: 639px)';
const SINGLE = '@media (max-width: 899px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Quarry's copper, plus warm neutrals so the sheet and page belong together. */
const theme = {
  '--color-accent': 'light-dark(#A8431A, #F0A27C)',
  '--color-text-accent': 'light-dark(#9A3B14, #F3B192)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2C1006)',
  '--color-accent-muted': 'light-dark(rgba(168, 67, 26, 0.09), rgba(240, 162, 124, 0.14))',
  '--color-background-body': 'light-dark(#F6F3EF, #131110)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1A18)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1A18)',
  '--color-text-secondary': 'light-dark(#655A51, #B3AAA2)',
  '--color-border-emphasized': 'light-dark(#D8D0C8, #4A4540)',
  '--q-turn': 'light-dark(#EAE4DD, #2A2724)',
  '--q-dot': 'light-dark(#8C8078, #8E857D)',
  '--q-over': 'light-dark(rgba(196, 30, 58, 0.09), rgba(255, 128, 140, 0.13))',
  '--q-over-ink': 'light-dark(#A5142F, #FF9DA8)',
  '--q-add': 'light-dark(rgba(26, 138, 62, 0.12), rgba(74, 200, 116, 0.14))',
  '--q-add-ink': 'light-dark(#12692F, #7FDDA0)',
  '--q-cut': 'light-dark(rgba(200, 40, 60, 0.10), rgba(250, 110, 125, 0.13))',
  '--q-cut-ink': 'light-dark(#AC1B35, #FF9DA8)',
  '--q-keyword': 'light-dark(#8A3412, #F3B192)',
  '--q-fn': 'light-dark(#1F5F8B, #8EC9F0)',
  '--q-string': 'light-dark(#2F6B2A, #A6D99B)',
  '--q-number': 'light-dark(#7A4A00, #EBC57A)',
  '--q-comment': 'light-dark(#7B7067, #968C84)',
} as CSSProperties;

const pulse = stylex.keyframes({'0%': {opacity: 0.35}, '50%': {opacity: 1}, '100%': {opacity: 0.35}});
const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const s = stylex.create({
  root: {height: '100dvh', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: -2},
  grow: {flexGrow: 1, minWidth: 0},
  truncate: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  strong: {fontWeight: 600},
  mono: {fontFamily: 'var(--font-family-code)', fontVariantNumeric: 'tabular-nums'},
  plus: {color: 'var(--q-add-ink)'},
  minus: {color: 'var(--q-cut-ink)'},

  // ---- conversation ----
  chat: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  chatHead: {display: 'flex', alignItems: 'center', gap: 10, height: 56, flexShrink: 0, paddingInline: 20},
  topBar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, flexShrink: 0, paddingInline: 16, boxSizing: 'border-box'},
  mark: {width: 24, height: 24, flexShrink: 0},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 20, paddingTop: 16, paddingBottom: 20, maskImage: 'linear-gradient(to bottom, transparent 0, black 24px)'},
  turns: {display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 640, marginInline: 'auto'},
  turn: {animationName: {default: rise, [CALM]: 'none'}, animationDuration: '260ms', animationTimingFunction: EASE},
  you: {alignSelf: 'flex-end', maxWidth: '88%', paddingBlock: 10, paddingInline: 14, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--q-turn)', overflowWrap: 'anywhere'},
  reply: {display: 'flex', flexDirection: 'column', gap: 10},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '24px', textWrap: 'pretty'},
  busy: {animationName: {default: pulse, [CALM]: 'none'}, animationDuration: '1400ms', animationIterationCount: 'infinite', color: 'var(--color-text-secondary)'},
  lineRef: {marginBottom: 4, fontSize: '0.75rem', color: 'var(--color-text-secondary)'},

  link: {display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, paddingInline: 12, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'var(--color-background-surface)', ':hover': 'var(--color-accent-muted)'}, boxShadow: 'inset 0 0 0 1px var(--color-border)', transitionProperty: 'background-color, box-shadow', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  linkOn: {boxShadow: 'inset 0 0 0 1.5px var(--color-accent)'},
  stamp: {display: 'grid', placeItems: 'center', width: 34, height: 34, flexShrink: 0, borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontWeight: 700, fontSize: '0.8125rem'},
  stampOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},

  // ---- composer ----
  foot: {flexShrink: 0, paddingInline: 20, paddingBottom: 16},
  footInner: {maxWidth: 640, marginInline: 'auto'},
  asks: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10},
  ask: {height: {default: 32, [SINGLE]: 40}, paddingInline: 14, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-overlay-pressed)'}, color: 'var(--color-text-accent)', fontSize: '0.8125rem', fontWeight: 500},
  box: {borderRadius: 20, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized), 0 4px 14px var(--color-shadow)', ':focus-within': '0 0 0 1.5px var(--color-accent), 0 4px 14px var(--color-shadow)'}},
  field: {display: 'block', width: '100%', height: 60, boxSizing: 'border-box', paddingInline: 16, paddingTop: 14, paddingBottom: 4, borderWidth: 0, outline: 'none', resize: 'none', backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: {default: '0.9375rem', [PHONE]: '1rem'}, lineHeight: '22px', '::placeholder': {color: 'var(--color-text-secondary)'}},
  boxFoot: {display: 'flex', alignItems: 'center', gap: 8, paddingInlineStart: 8, paddingInlineEnd: 8, paddingBottom: 8},
  chip: {display: 'inline-flex', alignItems: 'center', gap: 4, height: 26, marginInlineStart: 12, marginTop: 10, paddingInlineStart: 10, paddingInlineEnd: 2, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)', fontSize: '0.75rem', fontWeight: 500},
  chipX: {display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: 'var(--radius-full)', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},

  // ---- artifact ----
  stage: {height: '100%', boxSizing: 'border-box', paddingBlock: {default: 10, [SINGLE]: 0}, paddingInlineEnd: {default: 10, [SINGLE]: 0}},
  sheet: {display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, overflow: 'hidden', borderRadius: {default: 'var(--radius-container)', [SINGLE]: 0}, backgroundColor: 'var(--color-background-surface)', boxShadow: '0 0 0 1px var(--color-border), 0 1px 3px var(--color-shadow)'},
  file: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, paddingBlock: 10, paddingInlineStart: {default: 20, [PHONE]: 16}, paddingInlineEnd: {default: 12, [PHONE]: 16}, flexShrink: 0},
  fileName: {fontSize: '0.875rem', fontWeight: 600},
  fileActions: {display: 'flex', gap: 2, marginInlineEnd: {default: 0, [PHONE]: -8}},
  views: {order: {default: 0, [PHONE]: 3}, width: {default: 'auto', [PHONE]: '100%'}},
  rail: {display: 'flex', alignItems: 'stretch', gap: 6, flexShrink: 0, margin: 0, paddingBlock: 0, paddingInline: {default: 20, [PHONE]: 16}, paddingBottom: 12, listStyle: 'none', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  railItem: {flexGrow: 1, flexBasis: 0, minWidth: 0},
  railItemOn: {flexGrow: {default: 1, [PHONE]: 3}},
  stop: {display: 'block', width: '100%', minHeight: {default: 44, [PHONE]: 44}, paddingTop: 10, boxSizing: 'border-box', position: 'relative', borderRadius: 4, color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}, '::before': {content: '""', position: 'absolute', insetInline: 0, top: 0, height: 4, borderRadius: 4, backgroundColor: 'var(--color-border-emphasized)'}},
  stopDone: {'::before': {backgroundColor: 'var(--color-accent)', opacity: 0.35}},
  stopOn: {color: 'var(--color-text-primary)', '::before': {backgroundColor: 'var(--color-accent)', opacity: 1}},
  stopLine: {display: 'flex', alignItems: 'baseline', gap: 6, fontSize: '0.8125rem'},
  railCaption: {display: {default: 'inline', [PHONE]: 'none'}},
  railCaptionOn: {display: 'inline'},
  body: {flexGrow: 1, minHeight: 0, overflow: 'auto'},

  // ---- preview ----
  preview: {paddingInline: {default: 32, [PHONE]: 16}, paddingTop: {default: 24, [PHONE]: 18}, paddingBottom: 32, maxWidth: 940, marginInline: 'auto'},
  lead: {display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12},
  flagged: {display: 'flex', alignItems: 'baseline', gap: 8},
  bigNumber: {fontSize: '1.75rem', lineHeight: '32px', fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  strip: {position: 'relative', height: 118, marginTop: 18, marginInline: 12},
  zone: {position: 'absolute', top: 0, bottom: 26, borderRadius: 6},
  zoneFlag: {backgroundColor: 'var(--color-accent-muted)'},
  zoneOver: {backgroundColor: 'var(--q-over)', borderInlineStartWidth: 1.5, borderInlineStartStyle: 'dashed', borderInlineStartColor: 'var(--q-over-ink)', borderRadius: 0},
  zoneText: {position: 'absolute', top: 6, insetInlineStart: 8, fontSize: '0.75rem', lineHeight: '16px', fontWeight: 600, color: 'var(--q-over-ink)', whiteSpace: 'nowrap'},
  axis: {position: 'absolute', bottom: 25, insetInline: 0, height: 1, backgroundColor: 'var(--color-border-emphasized)'},
  tick: {position: 'absolute', bottom: 0, transform: 'translateX(-50%)', fontSize: '0.75rem', lineHeight: '16px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  at: (left: string) => ({insetInlineStart: left}),
  span: (left: string, width: string) => ({insetInlineStart: left, width}),
  dot: {position: 'absolute', display: 'grid', placeItems: 'center', width: 24, height: 24, marginInlineStart: -12, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--q-dot)', color: 'var(--color-background-surface)', fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.02em', textAlign: 'center', boxShadow: '0 0 0 2px var(--color-background-surface)', outlineOffset: 2, transitionProperty: 'inset-inline-start, bottom, background-color', transitionDuration: {default: '520ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  dotPlace: (left: string, bottom: number) => ({insetInlineStart: left, bottom}),
  dotFlag: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  dotOver: {backgroundColor: 'var(--q-over-ink)', color: 'var(--color-background-surface)'},
  dotOn: {boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--color-text-primary)', zIndex: 1},
  handle: {position: 'absolute', top: -4, bottom: 22, width: 2, marginInlineStart: -1, backgroundColor: 'var(--color-accent)', pointerEvents: 'none', '::before': {content: '""', position: 'absolute', top: -6, insetInlineStart: -6, width: 14, height: 14, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--color-accent)', boxShadow: '0 0 0 3px var(--color-background-surface)'}},
  handleFocus: {boxShadow: {default: 'none', ':has(+ input:focus-visible)': '0 0 0 3px var(--color-accent-muted)'}},
  range: {position: 'absolute', top: -18, insetInline: -8, width: 'calc(100% + 16px)', height: 28, margin: 0, opacity: 0, cursor: 'ew-resize'},

  warn: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14, paddingBlock: 8, paddingInlineStart: 14, paddingInlineEnd: 8, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--q-over)', color: 'var(--q-over-ink)', fontWeight: 500},

  table: {marginTop: 18},
  cols: {display: 'grid', gridTemplateColumns: {default: '52px minmax(0, 1fr) 124px 64px 168px 20px', [PHONE]: '44px minmax(0, 1fr) 104px 16px'}, alignItems: 'center', columnGap: {default: 16, [PHONE]: 10}},
  colHead: {height: 32, fontSize: '0.75rem', color: 'var(--color-text-secondary)', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  row: {width: '100%', height: 42, borderRadius: 0, backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}},
  rowWrap: {borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  rowOpen: {backgroundColor: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'}},
  desk: {display: {default: 'block', [PHONE]: 'none'}},
  end: {textAlign: 'end'},
  rankCell: {display: 'flex', alignItems: 'baseline', gap: 6, paddingInlineStart: 8, fontVariantNumeric: 'tabular-nums'},
  move: {fontSize: '0.75rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'},
  moveUp: {color: 'var(--color-text-accent)'},
  moveDown: {color: 'var(--color-text-secondary)'},
  spark: {display: 'block', width: 124, height: 22, overflow: 'visible'},
  score: {display: 'flex', alignItems: 'center', gap: 10},
  scoreTrack: {position: 'relative', flexGrow: 1, height: 6, borderRadius: 6, backgroundColor: 'var(--color-border)', overflow: 'hidden'},
  scoreFill: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, borderRadius: 6, backgroundColor: 'var(--q-dot)', transitionProperty: 'width', transitionDuration: {default: '520ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  scoreFlag: {backgroundColor: 'var(--color-accent)'},
  scoreOver: {backgroundColor: 'var(--q-over-ink)'},
  wide: (width: string) => ({width}),
  scoreNumber: {width: 34, textAlign: 'end', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  overInk: {color: 'var(--q-over-ink)'},
  chevron: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)', transitionProperty: 'transform', transitionDuration: {default: '160ms', [CALM]: '0ms'}},
  chevronOpen: {transform: 'rotate(90deg)'},

  sum: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 10, paddingBlock: 14, paddingInlineStart: {default: 68, [PHONE]: 12}, paddingInlineEnd: 12, backgroundColor: 'var(--color-accent-muted)'},
  term: {display: 'inline-flex', alignItems: 'center', gap: 10},
  part: {display: 'flex', flexDirection: 'column', gap: 2, minWidth: 72},
  partValue: {fontSize: '1.0625rem', lineHeight: '22px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  sign: {fontSize: '1.0625rem', color: 'var(--color-text-secondary)', paddingInline: 2},

  // ---- code ----
  code: {margin: 0, paddingBlock: 12, minWidth: 'max-content', fontFamily: 'var(--font-family-code)', fontSize: '0.8125rem', lineHeight: '22px', fontVariantLigatures: 'none'},
  codeLine: {display: 'flex', minHeight: 22, paddingInlineEnd: 24, whiteSpace: 'pre'},
  codeAdd: {backgroundColor: 'var(--q-add)'},
  codeCut: {backgroundColor: 'var(--q-cut)'},
  codePicked: {backgroundColor: 'var(--color-accent-muted)'},
  lineNo: {position: 'sticky', insetInlineStart: 0, width: 56, flexShrink: 0, paddingInlineEnd: 16, boxSizing: 'border-box', textAlign: 'end', color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-accent)'}, backgroundColor: 'var(--color-background-surface)', fontVariantNumeric: 'tabular-nums', userSelect: 'none'},
  gutter: {width: 38, flexShrink: 0, paddingInlineEnd: 8, boxSizing: 'border-box', textAlign: 'end', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', userSelect: 'none'},
  sign2: {width: 22, flexShrink: 0, textAlign: 'center', userSelect: 'none', fontWeight: 700},
  fold: {display: 'flex', alignItems: 'center', gap: 8, position: 'sticky', insetInlineStart: 0, height: 32, marginBlock: 4, paddingInline: 20, width: '100%', boxSizing: 'border-box', backgroundColor: {default: 'var(--color-overlay-hover)', ':hover': 'var(--color-accent-muted)'}, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: '0.75rem'},
  kKeyword: {color: 'var(--q-keyword)', fontWeight: 600},
  kFn: {color: 'var(--q-fn)'},
  kString: {color: 'var(--q-string)'},
  kNumber: {color: 'var(--q-number)'},
  kComment: {color: 'var(--q-comment)', fontStyle: 'italic'},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

function QuarryMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M12 2 21 7v5l-9 5-9-5V7z" style={{fill: 'var(--color-accent)'}} />
      <path d="M3 12v5l9 5v-5z" style={{fill: 'var(--color-accent)'}} opacity="0.62" />
      <path d="M21 12v5l-9 5v-5z" style={{fill: 'var(--color-accent)'}} opacity="0.34" />
    </svg>
  );
}

const SQL = /(--.*)|('[^']*')|\\b(\\d+(?:\\.\\d+)?)\\b|\\b([A-Za-z_]+)\\b/g;
const FUNCTIONS = new Set(['COUNT', 'SUM', 'ROUND', 'LEAST', 'POWER', 'DATE_TRUNC', 'DATE_DIFF', 'COALESCE']);

function SqlText({text}: {text: string}) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(SQL)) {
    const at = match.index;
    const word = match[0];
    const tone = match[1]
      ? s.kComment
      : match[2]
        ? s.kString
        : match[3]
          ? s.kNumber
          : FUNCTIONS.has(word)
            ? s.kFn
            : word === word.toUpperCase()
              ? s.kKeyword
              : null;
    if (tone) {
      out.push(text.slice(last, at));
      out.push(
        <span key={at} {...stylex.props(tone)}>
          {word}
        </span>,
      );
      last = at + word.length;
    }
  }
  out.push(text.slice(last));
  return <span>{out}</span>;
}

function Delta({id}: {id: VersionId}) {
  const cut = countOf(id, 'cut');
  return (
    <span {...stylex.props(s.small, s.strong)}>
      <span {...stylex.props(s.plus)}>+{countOf(id, 'add')}</span>
      {cut > 0 && <span {...stylex.props(s.minus)}> −{cut}</span>}
    </span>
  );
}

function VersionLink({id, isOn, onOpen}: {id: VersionId; isOn: boolean; onOpen: () => void}) {
  const version = VERSIONS[id];
  return (
    <Tap xstyle={[s.link, isOn && s.linkOn]} onClick={onOpen} aria-label={\`Open version \${id.slice(1)}, \${version.label}\`}>
      <span {...stylex.props(s.stamp, isOn && s.stampOn)}>{id}</span>
      <span {...stylex.props(s.grow)}>
        <span {...stylex.props(s.strong, s.truncate)} style={{display: 'block'}}>
          {version.label}
        </span>
        <span {...stylex.props(s.small)}>
          {version.time}, written in {version.took}
        </span>
      </span>
      <Delta id={id} />
    </Tap>
  );
}

function VersionRail({ids, active, onPick}: {ids: VersionId[]; active: VersionId; onPick: (id: VersionId) => void}) {
  return (
    <ol aria-label="Versions" {...stylex.props(s.rail)}>
      {ids.map(id => {
        const isOn = id === active;
        return (
          <li key={id} {...stylex.props(s.railItem, isOn && s.railItemOn)}>
            <Tap xstyle={[s.stop, ORDER.indexOf(id) < ORDER.indexOf(active) && s.stopDone, isOn && s.stopOn]} aria-current={isOn ? 'step' : undefined} onClick={() => onPick(id)}>
              <span {...stylex.props(s.stopLine)}>
                <span {...stylex.props(s.strong)}>{id}</span>
                <span {...stylex.props(s.truncate, s.railCaption, isOn && s.railCaptionOn)}>{VERSIONS[id].label}</span>
              </span>
            </Tap>
          </li>
        );
      })}
    </ol>
  );
}

function Spark({weeks}: {weeks: number[]}) {
  const top = 260;
  return (
    <svg viewBox="0 0 124 22" aria-hidden="true" {...stylex.props(s.spark)}>
      {weeks.map((n, i) => {
        const height = Math.max(1.5, (n / top) * 22);
        return <rect key={i} x={i * 9.6} y={22 - height} width="7" height={height} rx="1.5" style={{fill: 'var(--q-dot)'}} opacity="0.75" />;
      })}
    </svg>
  );
}

/** Stack dots that would touch, so every account stays clickable. */
function placeDots(scores: {id: string; x: number}[], minGap: number) {
  const lanes: number[] = [];
  const out: Record<string, number> = {};
  for (const item of [...scores].sort((a, b) => a.x - b.x)) {
    let lane = lanes.findIndex(right => item.x - right >= minGap);
    if (lane === -1) {
      lane = lanes.length;
    }
    lanes[lane] = item.x;
    out[item.id] = Math.min(lane, 2);
  }
  return out;
}

interface PreviewProps {
  version: VersionId;
  threshold: number;
  onThreshold: (next: number) => void;
  picked: string | null;
  onPick: (id: string | null) => void;
  onCap: () => void;
  isBusy: boolean;
}

function Preview({version, threshold, onThreshold, picked, onPick, onCap, isBusy}: PreviewProps) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const rows = useMemo(() => rank(version), [version]);
  const prior = before(version);
  const priorRank = useMemo(() => (prior ? rank(prior).map(row => row.account.id) : []), [prior]);
  const over = rows.filter(row => row.score.total > 1);
  const max = over.length > 0 ? 1.4 : 1;
  const flagged = rows.filter(row => row.score.total >= threshold).length;
  const pct = (n: number) => \`\${(n / max) * 100}%\`;
  const lanes = placeDots(
    rows.map(row => ({id: row.account.id, x: (row.score.total / max) * 100})),
    isPhone ? 8 : 3.4,
  );

  return (
    <div {...stylex.props(s.preview)}>
      <div {...stylex.props(s.lead)}>
        <div>
          <Heading level={2}>Churn risk by account</Heading>
          <div {...stylex.props(s.quiet)}>12 sample accounts, 13 weeks ending Jul 1</div>
        </div>
        <div {...stylex.props(s.flagged)} role="status">
          <span {...stylex.props(s.bigNumber)}>{flagged}</span>
          <span {...stylex.props(s.quiet)}>at {threshold.toFixed(2)} or above</span>
        </div>
      </div>

      <div {...stylex.props(s.strip)}>
        <div {...stylex.props(s.zone, s.zoneFlag, s.span(pct(threshold), pct(Math.min(1, max) - threshold)))} />
        {over.length > 0 && (
          <div {...stylex.props(s.zone, s.zoneOver, s.span(pct(1), pct(max - 1)))}>
            <span {...stylex.props(s.zoneText)}>Above 1.0</span>
          </div>
        )}
        <div {...stylex.props(s.axis)} />
        {[0, 0.25, 0.5, 0.75, 1].map(n => (
          <span key={n} {...stylex.props(s.tick, s.at(pct(n)))}>
            {n.toFixed(n % 0.5 === 0 ? 1 : 2)}
          </span>
        ))}
        <div {...stylex.props(s.handle, s.handleFocus, s.at(pct(threshold)))} />
        <input type="range" aria-label="Flag accounts at or above" min={0} max={max} step={0.05} value={threshold} onChange={event => onThreshold(Math.min(1, Number(event.target.value)))} {...stylex.props(s.range)} />
        {ACCOUNTS.map(account => {
          const total = scoreOf(account, version).total;
          return (
            <Tap
              key={account.id}
              aria-label={\`\${account.name}, \${total.toFixed(2)}\`}
              aria-pressed={picked === account.id}
              title={\`\${account.name}, \${total.toFixed(2)}\`}
              xstyle={[s.dot, s.dotPlace(pct(total), 28 + lanes[account.id] * 21), total >= threshold && s.dotFlag, total > 1 && s.dotOver, picked === account.id && s.dotOn]}
              onClick={() => onPick(picked === account.id ? null : account.id)}>
              {account.code}
            </Tap>
          );
        })}
      </div>

      {over.length > 0 && (
        <div {...stylex.props(s.warn)}>
          <Icon icon={TriangleAlertIcon} size="sm" color="inherit" />
          <span {...stylex.props(s.grow)}>
            {over.map(row => row.account.name).join(' and ')} scored above the 0 to 1 range.
          </span>
          <Button label={CAP_PROMPT} size="sm" variant="secondary" onClick={onCap} isDisabled={isBusy} />
        </div>
      )}

      <div {...stylex.props(s.table)}>
        <div {...stylex.props(s.cols, s.colHead)}>
          <span style={{paddingInlineStart: 8}}>Rank</span>
          <span>Account</span>
          <span {...stylex.props(s.desk)}>Weekly events</span>
          <span {...stylex.props(s.desk, s.end)}>Tickets</span>
          <span>Risk</span>
          <span />
        </div>
        {rows.map((row, i) => {
          const {account, score} = row;
          const isOpen = picked === account.id;
          const isFlagged = score.total >= threshold;
          const shift = prior ? priorRank.indexOf(account.id) - i : 0;
          return (
            <div key={account.id} {...stylex.props(s.rowWrap)}>
              <Tap xstyle={[s.cols, s.row, isOpen && s.rowOpen]} aria-expanded={isOpen} onClick={() => onPick(isOpen ? null : account.id)}>
                <span {...stylex.props(s.rankCell)}>
                  {i + 1}
                  {shift !== 0 && (
                    <span {...stylex.props(s.move, shift > 0 ? s.moveUp : s.moveDown)} title={\`\${shift > 0 ? 'Up' : 'Down'} \${Math.abs(shift)} since \${prior}\`}>
                      {shift > 0 ? '↑' : '↓'}
                      {Math.abs(shift)}
                    </span>
                  )}
                </span>
                <span {...stylex.props(s.truncate)}>
                  <span {...stylex.props(s.strong)}>{account.name}</span>
                  {!isPhone && <span {...stylex.props(s.small)}>&ensp;{TIER_LABEL[account.tier]}</span>}
                </span>
                <span {...stylex.props(s.desk)}>
                  <Spark weeks={account.weeks} />
                </span>
                <span {...stylex.props(s.desk, s.end, account.tickets === 0 && s.quiet)} style={{fontVariantNumeric: 'tabular-nums'}}>
                  {account.tickets}
                </span>
                <span {...stylex.props(s.score)}>
                  <span {...stylex.props(s.scoreTrack)}>
                    <span {...stylex.props(s.scoreFill, isFlagged && s.scoreFlag, score.total > 1 && s.scoreOver, s.wide(\`\${Math.min(score.total, 1) * 100}%\`))} />
                  </span>
                  <span {...stylex.props(s.scoreNumber, score.total > 1 && s.overInk)}>{score.total.toFixed(2)}</span>
                </span>
                <span {...stylex.props(s.chevron, isOpen && s.chevronOpen)}>
                  <Icon icon={ChevronRightIcon} size="sm" color="inherit" />
                </span>
              </Tap>
              {isOpen && (
                <div {...stylex.props(s.sum)}>
                  <Part value={score.base.toFixed(2)} label={\`\${Math.round(score.events).toLocaleString('en-US')} \${version === 'v1' ? 'events in 30 days' : 'weighted events'}\`} />
                  {(version === 'v3' || version === 'v4') && (
                    <>
                      <Part sign="×" value={score.weight.toFixed(2)} label={\`\${TIER_LABEL[account.tier]} plan\`} />
                      <Part sign="+" value={score.extra.toFixed(2)} label={\`\${account.tickets} open tickets\`} />
                    </>
                  )}
                  <Part sign="=" value={score.total.toFixed(2)} label={version === 'v4' && score.base * score.weight + score.extra > 1 ? \`capped from \${(score.base * score.weight + score.extra).toFixed(2)}\` : 'churn risk'} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The operator travels with its number, so a wrapped sum never ends on a sign. */
function Part({sign, value, label}: {sign?: string; value: string; label: string}) {
  return (
    <span {...stylex.props(s.term)}>
      {sign && <span {...stylex.props(s.sign)}>{sign}</span>}
      <span {...stylex.props(s.part)}>
        <span {...stylex.props(s.partValue)}>{value}</span>
        <span {...stylex.props(s.small)}>{label}</span>
      </span>
    </span>
  );
}

function CodeView({version, picked, onPick}: {version: VersionId; picked: number | null; onPick: (line: number) => void}) {
  return (
    <pre {...stylex.props(s.code)}>
      {VERSIONS[version].code.split('\\n').map((text, i) => (
        <div key={i} {...stylex.props(s.codeLine, picked === i + 1 && s.codePicked)}>
          <Tap xstyle={s.lineNo} aria-label={\`Ask about line \${i + 1}\`} aria-pressed={picked === i + 1} onClick={() => onPick(i + 1)}>
            {i + 1}
          </Tap>
          <SqlText text={text} />
        </div>
      ))}
    </pre>
  );
}

const CONTEXT = 3;

function Changes({version}: {version: VersionId}) {
  const [opened, setOpened] = useState<number[]>([]);
  const lines = DIFFS[version];
  // Fold runs of unchanged lines, keeping three either side of an edit.
  const near = lines.map((_, i) => lines.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some(line => line.kind !== 'same'));
  const blocks: {start: number; lines: DiffLine[]; isFold: boolean}[] = [];
  lines.forEach((line, i) => {
    const last = blocks[blocks.length - 1];
    if (last && last.isFold === !near[i]) {
      last.lines.push(line);
    } else {
      blocks.push({start: i, lines: [line], isFold: !near[i]});
    }
  });
  return (
    <pre {...stylex.props(s.code)}>
      {blocks.map(block =>
        block.isFold && !opened.includes(block.start) ? (
          <Tap key={block.start} xstyle={s.fold} onClick={() => setOpened([...opened, block.start])}>
            <Icon icon={UnfoldVerticalIcon} size="xsm" color="inherit" />
            Show {block.lines.length} unchanged {block.lines.length === 1 ? 'line' : 'lines'}
          </Tap>
        ) : (
          <Fragment key={block.start}>
            {block.lines.map((line, i) => (
              <div key={i} {...stylex.props(s.codeLine, line.kind === 'add' && s.codeAdd, line.kind === 'cut' && s.codeCut)}>
                <span {...stylex.props(s.gutter)}>{line.oldNo}</span>
                <span {...stylex.props(s.gutter)}>{line.newNo}</span>
                <span {...stylex.props(s.sign2, line.kind === 'add' && s.plus, line.kind === 'cut' && s.minus)}>{line.kind === 'add' ? '+' : line.kind === 'cut' ? '−' : ' '}</span>
                <SqlText text={line.text} />
              </div>
            ))}
          </Fragment>
        ),
      )}
    </pre>
  );
}

// ============= PAGE =============

type View = 'preview' | 'code' | 'changes';
const FILE = 'churn_risk_scores.sql';

export default function AiChatArtifact() {
  const isSingle = useMediaQuery('(max-width: 899px)');
  const isNarrow = useMediaQuery('(max-width: 1099px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [pane, setPane] = useState<'chat' | 'artifact'>('chat');
  const [turns, setTurns] = useState(OPENING);
  const [ids, setIds] = useState<VersionId[]>(['v1', 'v2', 'v3']);
  const [active, setActive] = useState<VersionId>('v3');
  const [view, setView] = useState<View>('preview');
  const [threshold, setThreshold] = useState(0.7);
  const [picked, setPicked] = useState<string | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [model, setModel] = useState('deep');
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const {copy, isCopied} = useClipboard();

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [turns, busy, pane, isSingle, line]);

  const open = (id: VersionId) => {
    setActive(id);
    setLine(null);
    setPane('artifact');
  };

  const answer = (text: string, isTyped: boolean): {wait: string; reply: Omit<Turn, 'id' | 'from'>; after?: () => void} => {
    const ask = text.toLowerCase();
    if (/\\bcap\\b|clamp|limit|above 1/.test(ask)) {
      if (ids.includes('v4')) {
        return {wait: 'Reading the query', reply: {text: 'The cap is already in version 4. Nothing scores above 1.0 there.', version: 'v4'}, after: () => setActive('v4')};
      }
      return {
        wait: \`Editing \${FILE}\`,
        reply: {text: 'The whole score is now wrapped in LEAST(1.0, …). Halden Systems drops to exactly 1.0 and stays in first place. No other score changed.', version: 'v4'},
        after: () => {
          setIds([...ORDER]);
          setActive('v4');
        },
      };
    }
    const named = ACCOUNTS.find(account => ask.includes(account.name.split(' ')[0].toLowerCase()));
    if (named) {
      const score = scoreOf(named, active);
      const place = rank(active).findIndex(row => row.account.id === named.id) + 1;
      return {
        wait: 'Checking the scores',
        reply: {
          text: \`\${named.name} ranks \${place} of 12 in \${active} with a score of \${score.total.toFixed(2)}. Weekly events went from \${named.weeks[0]} to \${named.weeks[12]} over 13 weeks, and it has \${named.tickets} open \${named.tickets === 1 ? 'ticket' : 'tickets'}. I opened its row in the preview.\`,
        },
        after: () => {
          setView('preview');
          setPicked(named.id);
        },
      };
    }
    if (isTyped && line !== null) {
      const code = VERSIONS[active].code.split('\\n')[line - 1].trim();
      return {wait: 'Reading the query', reply: {text: \`Line \${line} of \${active} is \${code ? \`“\${code}”\` : 'blank'}. Tell me what you want it to do instead and I will write the next version.\`}};
    }
    return {wait: 'Thinking', reply: {text: \`I can do that in the next version. The query in \${active} is unchanged for now. Which accounts should I check the result against?\`}};
  };

  const send = (raw: string, isTyped = false) => {
    const text = raw.trim();
    if (!text || busy) {
      return;
    }
    const {wait, reply, after} = answer(text, isTyped);
    const base = \`t\${turns.length + 1}\`;
    setTurns([...turns, {id: base, from: 'you', text, line: (isTyped ? line : null) ?? undefined}]);
    setDraft('');
    setLine(null);
    setBusy(wait);
    timer.current = setTimeout(() => {
      setBusy(null);
      setTurns(now => [...now, {id: \`\${base}r\`, from: 'quarry', ...reply}]);
      after?.();
    }, 1500);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft, true);
    }
  };

  const download = () => {
    const link = document.createElement('a');
    link.href = \`data:text/plain;charset=utf-8,\${encodeURIComponent(VERSIONS[active].code)}\`;
    link.download = FILE;
    link.click();
  };

  const asks = [ids.includes('v4') ? null : CAP_PROMPT, turns.some(turn => turn.text === EXPLAIN_PROMPT) ? null : EXPLAIN_PROMPT].filter((ask): ask is string => ask !== null);

  const chat = (
    <section aria-label="Conversation" {...stylex.props(s.chat)}>
      {!isSingle && (
        <div {...stylex.props(s.chatHead)}>
          <QuarryMark />
          <Heading level={3} accessibilityLevel={1} maxLines={1}>
            Churn risk scoring
          </Heading>
        </div>
      )}
      <div ref={log} {...stylex.props(s.log)}>
        <div {...stylex.props(s.turns)} role="log" aria-label="Messages">
          {turns.map(turn =>
            turn.from === 'you' ? (
              <div key={turn.id} {...stylex.props(s.turn, s.you)}>
                {turn.line !== undefined && (
                  <div {...stylex.props(s.lineRef)}>
                    {FILE}, line {turn.line}
                  </div>
                )}
                {turn.text}
              </div>
            ) : (
              <div key={turn.id} {...stylex.props(s.turn, s.reply)}>
                <p {...stylex.props(s.prose)}>{turn.text}</p>
                {turn.version && <VersionLink id={turn.version} isOn={active === turn.version} onOpen={() => turn.version && open(turn.version)} />}
              </div>
            ),
          )}
          {busy && <div {...stylex.props(s.busy)}>{busy}…</div>}
        </div>
      </div>
      <div {...stylex.props(s.foot)}>
        <div {...stylex.props(s.footInner)}>
          {asks.length > 0 && !busy && (
            <div {...stylex.props(s.asks)}>
              {asks.map(ask => (
                <Tap key={ask} xstyle={s.ask} onClick={() => send(ask)}>
                  {ask}
                </Tap>
              ))}
            </div>
          )}
          <div {...stylex.props(s.box)}>
            {line !== null && (
              <span {...stylex.props(s.chip)}>
                {active}, line {line}
                <Tap xstyle={s.chipX} aria-label="Remove line reference" onClick={() => setLine(null)}>
                  <Icon icon={XIcon} size="xsm" color="inherit" />
                </Tap>
              </span>
            )}
            <textarea ref={field} aria-label="Message Quarry" placeholder={line === null ? 'Ask for a change' : \`What about line \${line}?\`} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} {...stylex.props(s.field)} />
            <div {...stylex.props(s.boxFoot)}>
              <Selector
                label="Model"
                isLabelHidden
                size="sm"
                variant="ghost"
                value={model}
                onChange={setModel}
                options={[
                  {value: 'deep', label: 'Quarry Deep', description: 'Best for multi-step edits'},
                  {value: 'quick', label: 'Quarry Quick', description: 'Best for small changes'},
                ]}
              />
              <span {...stylex.props(s.grow)} />
              <IconButton label="Send" variant="primary" size={isSingle ? 'lg' : 'md'} icon={<Icon icon={ArrowUpIcon} size="sm" color="inherit" />} isDisabled={draft.trim() === '' || busy !== null} onClick={() => send(draft, true)} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  const artifact = (
    <div {...stylex.props(s.stage)}>
      <section aria-label="Artifact" {...stylex.props(s.sheet)}>
        <div {...stylex.props(s.file)}>
          <span {...stylex.props(s.grow, s.truncate, s.fileName)}>{FILE}</span>
          <div {...stylex.props(s.views)}>
            <SegmentedControl label="View" size="sm" layout={isPhone ? 'fill' : 'hug'} value={view} onChange={next => setView(next as View)}>
              <SegmentedControlItem value="preview" label="Preview" />
              <SegmentedControlItem value="code" label="Code" />
              <SegmentedControlItem value="changes" label="Changes" />
            </SegmentedControl>
          </div>
          <div {...stylex.props(s.fileActions)}>
            <IconButton label={isCopied ? 'Copied' : 'Copy query'} tooltip={isCopied ? 'Copied' : 'Copy query'} variant="ghost" icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" color="inherit" />} onClick={() => void copy(VERSIONS[active].code)} />
            <IconButton label="Download file" tooltip="Download file" variant="ghost" icon={<Icon icon={DownloadIcon} size="sm" color="inherit" />} onClick={download} />
          </div>
        </div>
        <VersionRail ids={ids} active={active} onPick={open} />
        <div key={\`\${view}-\${active}\`.replace(/^preview-.*/, 'preview')} {...stylex.props(s.body)} tabIndex={0} aria-label={\`\${view === 'preview' ? 'Preview' : view === 'code' ? 'Code' : 'Changes'} of version \${active.slice(1)}\`} role="region">
          {view === 'preview' && <Preview version={active} threshold={threshold} onThreshold={setThreshold} picked={picked} onPick={setPicked} onCap={() => send(CAP_PROMPT)} isBusy={busy !== null} />}
          {view === 'code' && (
            <CodeView
              version={active}
              picked={line}
              onPick={next => {
                setLine(line === next ? null : next);
                if (!isSingle) {
                  field.current?.focus();
                }
              }}
            />
          )}
          {view === 'changes' && <Changes version={active} />}
        </div>
      </section>
    </div>
  );

  return (
    <div {...stylex.props(s.root)} style={theme}>
      {isSingle ? (
        <Layout
          height="fill"
          defaultHasDividers={false}
          header={
            <div {...stylex.props(s.topBar)}>
              <QuarryMark />
              <Heading level={3} accessibilityLevel={1} maxLines={1} xstyle={s.grow}>
                Churn risk scoring
              </Heading>
              <SegmentedControl label="Pane" size="sm" value={pane} onChange={next => setPane(next as 'chat' | 'artifact')}>
                <SegmentedControlItem value="chat" label="Chat" />
                <SegmentedControlItem value="artifact" label="Artifact" />
              </SegmentedControl>
            </div>
          }
          content={
            <LayoutContent padding={0} isScrollable={false}>
              {pane === 'chat' ? chat : artifact}
            </LayoutContent>
          }
        />
      ) : (
        <Layout
          height="fill"
          defaultHasDividers={false}
          start={
            <LayoutPanel width={isNarrow ? 340 : 420} padding={0} hasDivider={false} isScrollable={false}>
              {chat}
            </LayoutPanel>
          }
          content={
            <LayoutContent padding={0} isScrollable={false}>
              {artifact}
            </LayoutContent>
          }
        />
      )}
    </div>
  );
}
`;export{e as default};