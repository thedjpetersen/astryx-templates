var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Workspace Settings Modal: settings for a shared assistant, open over the
 * conversation they change. Each choice shows what it costs or does right away.
 *
 * Frame: the workspace (LayoutHeader, a conversation, a composer) dimmed under
 * a 920px Dialog. Inside it, a 212px list of sections beside one scrolling
 * panel: Model, Memory, Alerts, Spending, Delete.
 *
 * Model and effort change the price and speed of the same example message.
 * Memory can be edited, removed, or paused. The spending limit draws itself on
 * the month. Deleting asks for the workspace name. The gear opens it again,
 * and the conversation behind picks up the chosen model.
 *
 * Responsive contract:
 * - >=820px: section list beside the panel, dialog floating.
 * - <820px: dialog fills the screen and sections become tabs across the top.
 *
 * Container policy: one dialog, rows inside it. Model choices are the only
 * bordered blocks.
 *
 * Fixture policy: July 22, 2026, with fixed spending. No clocks or randomness.
 */

import {Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {
  ArrowUpIcon,
  BellIcon,
  CreditCardIcon,
  DownloadIcon,
  PencilIcon,
  SettingsIcon,
  SparklesIcon,
  Trash2Icon,
  UndoIcon,
  XIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type SectionId = 'model' | 'memory' | 'alerts' | 'spending' | 'delete';
type ModelId = 'quick' | 'steady' | 'deep';
type Effort = 'low' | 'medium' | 'high';

const WORKSPACE = 'harborline';

const SECTIONS: Array<{id: SectionId; name: string}> = [
  {id: 'model', name: 'Model'},
  {id: 'memory', name: 'Memory'},
  {id: 'alerts', name: 'Alerts'},
  {id: 'spending', name: 'Spending'},
  {id: 'delete', name: 'Delete'},
];

interface Model {
  id: ModelId;
  name: string;
  best: string;
  /** Seconds and cents for the example message at medium effort. */
  seconds: number;
  cents: number;
  answer: Record<Effort, string>;
}

const MODELS: Model[] = [
  {
    id: 'quick',
    name: 'Wren',
    best: 'Quick questions, short edits, sorting',
    seconds: 1.2,
    cents: 0.3,
    answer: {
      low: 'Tuesday, after the 10 AM release.',
      medium: 'Tuesday at 10 AM, right after release 418. Signups fell by about half.',
      high: 'Tuesday at 10 AM, right after release 418. Signups fell by about half, all from outside the US.',
    },
  },
  {
    id: 'steady',
    name: 'Heron',
    best: 'Everyday work, writing, code',
    seconds: 4.5,
    cents: 1.8,
    answer: {
      low: 'Tuesday at 10 AM. Release 418 changed the postcode field, and signups outside the US stopped.',
      medium:
        'Tuesday at 10 AM. Release 418 made the postcode field accept only five digits, so people outside the US got stuck there.',
      high: 'Tuesday at 10 AM. Release 418 made the postcode field accept only five digits. People outside the US got stuck, about 562 of them. The fix is one line, and I can write it now.',
    },
  },
  {
    id: 'deep',
    name: 'Albatross',
    best: 'Hard problems, long projects, research',
    seconds: 14,
    cents: 9,
    answer: {
      low: 'Tuesday at 10 AM. Release 418 changed the postcode rule and shut out everyone outside the US.',
      medium:
        'Tuesday at 10 AM. Release 418 changed the postcode rule and shut out everyone outside the US, about 562 people. I checked the ads and the payment page too, and both were fine.',
      high: 'Tuesday at 10 AM. Release 418 changed the postcode rule and shut out about 562 people outside the US. Ads and payments were fine. The only test tried 94107, which is why nothing caught it. I would fix the rule, add a London test, and email the 212 people who left an address.',
    },
  },
];
const modelOf = (id: ModelId) => MODELS.find(model => model.id === id) ?? MODELS[1];

const EFFORTS: Record<Effort, {name: string; times: number}> = {
  low: {name: 'Light', times: 0.6},
  medium: {name: 'Normal', times: 1},
  high: {name: 'Thorough', times: 2.4},
};
const EFFORT_IDS = Object.keys(EFFORTS) as Effort[];

interface Fact {
  id: number;
  text: string;
  from: string;
}
const FACTS: Fact[] = [
  {id: 1, text: 'We use pnpm, never npm', from: 'Told by Ines on June 4'},
  {
    id: 2,
    text: 'Money is always shown in US dollars, with no cents',
    from: 'Told by Hana on June 11',
  },
  {id: 3, text: 'The checkout team owns everything in services/payments', from: 'Learned June 19'},
  {id: 4, text: 'Releases go out Tuesday and Thursday at 10 AM', from: 'Learned July 2'},
  {id: 5, text: 'Ines wants short answers before noon', from: 'Told by Ines on July 9'},
  {id: 6, text: 'Test accounts end in @example.dev', from: 'Learned July 15'},
];

/** Dollars spent on each day of July so far. */
const SPENT = [14, 18, 6, 5, 21, 24, 19, 22, 26, 7, 4, 23, 28, 25, 31, 27, 9, 6, 29, 34, 38, 21];
const MONTH_DAYS = 31;
const BY_MODEL: Array<{id: ModelId; share: number}> = [
  {id: 'deep', share: 0.52},
  {id: 'steady', share: 0.39},
  {id: 'quick', share: 0.09},
];
const BILLS = [
  {month: 'June', amount: 512},
  {month: 'May', amount: 468},
  {month: 'April', amount: 391},
];

interface Alert {
  id: string;
  name: string;
  note: string;
  isOn: boolean;
}
const ALERTS: Alert[] = [
  {id: 'done', name: 'When long work finishes', note: 'Anything over 5 minutes', isOn: true},
  {id: 'ask', name: 'When it needs an answer', note: 'It waits until you reply', isOn: true},
  {id: 'fail', name: 'When something fails', note: 'After it has tried twice', isOn: true},
  {id: 'weekly', name: 'A summary every Friday', note: 'What it did and what it cost', isOn: false},
];

// ============= HELPERS =============

const dollars = (value: number) => \`$\${Math.round(value).toLocaleString('en-US')}\`;
const cents = (value: number) =>
  value < 1
    ? \`\${value.toFixed(1)}¢\`
    : value < 100
      ? \`\${value.toFixed(value < 10 ? 1 : 0)}¢\`
      : dollars(value / 100);
const seconds = (value: number) =>
  value < 10 ? \`\${value.toFixed(1)} s\` : \`\${Math.round(value)} s\`;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 819.98px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#A6452A, #F3A283)',
  '--color-text-accent': 'light-dark(#A6452A, #F3A283)',
  '--color-icon-accent': 'light-dark(#A6452A, #F3A283)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A1408)',
  '--color-accent-muted': 'light-dark(rgba(166, 69, 42, 0.08), rgba(243, 162, 131, 0.13))',
  '--color-background-body': 'light-dark(#F9F6F2, #131110)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1C1917)',
  '--color-background-card': 'light-dark(#FFFFFF, #1C1917)',
  '--color-text-secondary': 'light-dark(#6B615A, #B5AAA2)',
  '--color-border': 'light-dark(#EBE5DE, #342F2B)',
  '--color-border-emphasized': 'light-dark(#D3CAC1, #544C46)',
  '--st-side': 'light-dark(#F6F1EB, #171412)',
  '--st-calm': 'light-dark(#D9CFC5, #4C443E)',
  '--st-bad': 'light-dark(#B3261E, #FF988E)',
  '--st-bad-soft': 'light-dark(#FCEBE8, #3A1C19)',
  '--st-ink-1': 'light-dark(#A6452A, #F3A283)',
  '--st-ink-2': 'light-dark(#D99A6C, #B9744F)',
  '--st-ink-3': 'light-dark(#6E8B7B, #9DBFAC)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    // Buttons take their size from here.
    fontSize: 14,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 32,
    paddingInlineStart: {default: 'var(--spacing-2)', [PHONE]: 0},
  },
  mark: {width: 28, height: 28, flexShrink: 0},
  grow: {flexGrow: 1, minWidth: 0},

  // ---- the workspace behind ----
  talk: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100%',
    maxWidth: 760,
    marginInline: 'auto',
    paddingInline: 24,
    paddingBlockStart: 32,
    paddingBlockEnd: 24,
  },
  ask: {
    alignSelf: 'flex-end',
    maxWidth: '78%',
    paddingBlock: 10,
    paddingInline: 16,
    borderRadius: 18,
    backgroundColor: 'var(--color-accent-muted)',
    fontSize: 15,
    lineHeight: '23px',
  },
  reply: {
    margin: 0,
    marginBlockStart: 24,
    marginBlockEnd: 28,
    maxWidth: 640,
    fontSize: 15,
    lineHeight: '24px',
    textWrap: 'pretty',
  },
  composer: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBlockStart: 'auto',
    minHeight: 56,
    flexShrink: 0,
    paddingInlineStart: 20,
    paddingInlineEnd: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border-emphasized)',
      ':focus-within': 'var(--color-accent)',
    },
    borderRadius: 28,
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-secondary)',
    fontSize: 15,
  },
  composerInput: {
    flexGrow: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    outline: 'none',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 15,
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  composerModel: {
    marginInlineStart: 'auto',
    fontSize: 14,
    color: 'var(--color-text-primary)',
    whiteSpace: 'nowrap',
  },

  // ---- dialog ----
  shell: {
    display: 'flex',
    flexDirection: {default: 'row', [PHONE]: 'column'},
    height: {default: 'min(644px, calc(100dvh - 96px))', [PHONE]: '100dvh'},
    minHeight: 0,
  },
  side: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: {default: 14, [PHONE]: 8},
    width: {default: 212, [PHONE]: '100%'},
    flexShrink: 0,
    paddingBlockStart: {default: 20, [PHONE]: 14},
    paddingBlockEnd: {default: 14, [PHONE]: 8},
    paddingInline: {default: 12, [PHONE]: 12},
    backgroundColor: 'var(--st-side)',
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
    borderBlockEndWidth: {default: 0, [PHONE]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  sideHead: {
    display: 'flex',
    alignItems: 'center',
    minHeight: 28,
    paddingInline: {default: 10, [PHONE]: 4},
  },
  sideTitle: {margin: 0, outline: 'none', fontSize: 16, lineHeight: '22px', fontWeight: 650},
  tabs: {
    display: 'flex',
    flexDirection: {default: 'column', [PHONE]: 'row'},
    gap: 2,
    overflowX: {default: 'visible', [PHONE]: 'auto'},
    scrollbarWidth: 'none',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 36,
    paddingInline: {default: 10, [PHONE]: 11},
    flexShrink: 0,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {
      default: 'transparent',
      ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    textAlign: 'start',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  tabOn: {backgroundColor: 'var(--color-accent-muted)', fontWeight: 600},
  tabBad: {color: 'var(--st-bad)'},
  panel: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
  },
  panelHead: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    paddingBlockStart: {default: 20, [PHONE]: 18},
    paddingInlineStart: {default: 28, [PHONE]: 16},
    paddingInlineEnd: 14,
    paddingBlockEnd: 14,
  },
  h2: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '29px',
    fontWeight: 650,
    letterSpacing: '-0.015em',
  },
  lead: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    paddingInline: {default: 28, [PHONE]: 16},
    paddingBlockEnd: 28,
  },
  h3: {margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 650},
  gapTop: {marginBlockStart: 24},
  quiet: {color: 'var(--color-text-secondary)'},

  // ---- model ----
  models: {
    display: 'grid',
    gridTemplateColumns: {default: 'repeat(3, minmax(0, 1fr))', [PHONE]: 'minmax(0, 1fr)'},
    gap: 10,
  },
  model: {
    position: 'relative',
    display: 'grid',
    alignContent: 'start',
    gridTemplateColumns: {default: 'minmax(0, 1fr)', [PHONE]: '52px minmax(0, 1fr)'},
    columnGap: 12,
    minHeight: {default: 148, [PHONE]: 0},
    padding: 14,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: {
      default: 'var(--color-border)',
      ':hover': {
        default: 'var(--color-border)',
        [HOVER]: 'var(--color-border-emphasized)',
      },
    },
    borderRadius: 14,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  modelOn: {
    borderColor: 'var(--color-accent)',
    boxShadow: 'inset 0 0 0 1px var(--color-accent)',
    backgroundColor: 'var(--color-accent-muted)',
  },
  bird: {
    width: {default: 60, [PHONE]: 52},
    height: {default: 48, [PHONE]: 42},
    marginBlockEnd: {default: 10, [PHONE]: 0},
    color: 'var(--color-text-secondary)',
    gridRow: {default: 'auto', [PHONE]: '1 / 3'},
    alignSelf: {default: 'auto', [PHONE]: 'center'},
  },
  birdOn: {color: 'var(--color-accent)'},
  modelName: {fontSize: 15, lineHeight: '21px', fontWeight: 650},
  modelBest: {
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  efforts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 3,
    marginBlockStart: 8,
  },
  effort: {
    display: 'grid',
    gap: 6,
    padding: 0,
    paddingBlock: 4,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '18px',
    textAlign: 'center',
    cursor: 'pointer',
    borderRadius: 8,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  effortOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  effortBar: {
    height: 8,
    backgroundColor: 'var(--st-calm)',
    transitionProperty: 'background-color',
    transitionDuration: {default: '160ms', [REDUCED]: '0ms'},
  },
  effortLit: {backgroundColor: 'var(--color-accent)'},
  effortFirst: {borderStartStartRadius: 4, borderEndStartRadius: 4},
  effortLast: {borderStartEndRadius: 4, borderEndEndRadius: 4},
  sample: {
    marginBlockStart: 20,
    padding: 16,
    borderRadius: 14,
    backgroundColor: 'var(--st-side)',
  },
  sampleAsk: {margin: 0, fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  sampleText: {
    margin: 0,
    marginBlockStart: 4,
    minHeight: {default: 66, [PHONE]: 0},
    fontSize: 15,
    lineHeight: '22px',
    textWrap: 'pretty',
  },
  sampleEnd: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 22,
    rowGap: 2,
    marginBlockStart: 10,
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fontWeight: 650},

  // ---- rows ----
  rows: {listStyle: 'none', margin: 0, padding: 0},
  factRows: {marginBlockStart: 6},
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  rowText: {flexGrow: 1, minWidth: 0, paddingBlock: 9},
  rowName: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 550,
    textWrap: 'pretty',
  },
  rowNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  paused: {opacity: 0.6},
  rowEnd: {display: 'flex', gap: 2, flexShrink: 0},
  addRow: {display: 'flex', gap: 8, marginBlockStart: 14},

  // ---- spending ----
  bigLine: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 8,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 30,
    lineHeight: '38px',
    fontWeight: 650,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  bigNote: {fontFamily: 'var(--font-family-body)', fontSize: 14, fontWeight: 400, letterSpacing: 0},
  chart: {position: 'relative', height: 136, marginBlockStart: 12},
  chartSvg: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  chartTag: {
    position: 'absolute',
    insetInlineStart: 0,
    paddingInlineEnd: 6,
    backgroundColor: 'var(--color-background-surface)',
    fontSize: 12,
    lineHeight: '16px',
    fontWeight: 600,
    transform: 'translateY(-50%)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },
  chartAxis: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 6,
    marginBlockEnd: 18,
    fontSize: 12,
    lineHeight: '16px',
    color: 'var(--color-text-secondary)',
  },
  bad: {color: 'var(--st-bad)', fontWeight: 600},
  splitBar: {display: 'flex', gap: 2, height: 12, marginBlockStart: 10},
  splitPart: {borderRadius: 3},
  splitKey: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: 20,
    rowGap: 4,
    marginBlockStart: 9,
    fontSize: 14,
    lineHeight: '20px',
    fontVariantNumeric: 'tabular-nums',
  },
  splitItem: {display: 'inline-flex', alignItems: 'center', gap: 7},
  swatch: {width: 9, height: 9, borderRadius: 2.5},
  slim: {minHeight: 44},

  // ---- delete ----
  dangers: {display: 'grid', gap: 0},
  danger: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingBlock: 16,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  dangerText: {flexGrow: 1, flexBasis: 260, minWidth: 0},
  goodbye: {
    marginBlockStart: 20,
    padding: 18,
    borderRadius: 14,
    backgroundColor: 'var(--st-bad-soft)',
  },
  goodbyeRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 10,
    marginBlockStart: 14,
  },
  goodbyeInput: {flexGrow: 1, flexBasis: 220},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M6 17.5c4.6 0 6.6-2 8-5.2 1.1-2.6 3-4.3 5.6-4.3l2.4 1.7-2.2.8c-.2 5.6-3.6 9.6-8.6 9.6-2 0-3.9-.8-5.2-2.6Z"
        fill="var(--color-on-accent)"
      />
    </svg>
  );
}

/** Each model is a bird: the bigger the wings, the further it goes. */
function Bird({id, isOn}: {id: ModelId; isOn: boolean}) {
  return (
    <svg viewBox="0 0 60 48" aria-hidden="true" {...stylex.props(s.bird, isOn && s.birdOn)}>
      {id === 'quick' && (
        <g fill="currentColor">
          <path d="M20 32c-2-8 4-14 11-14 3 0 5-2 8-2 3 0 5 2 5 4l4 1-4 1.4c0 6.6-5 11.6-12 11.6-5 0-10 0-12-2Z" />
          <path d="M22 28 10 19l13 1.5Z" opacity="0.55" />
          <path
            d="M31 33v7M35 33v7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}
      {id === 'steady' && (
        <g fill="currentColor">
          <path d="M9 31c10-1 14-9 23-9 6 0 9-3 9-7 0-3 2-6 5-6 2 0 3.400 1 3.800 2.600L58 13.500l-8 1c0 11-7 19.500-19 19.500-8 0-16-.5-22-3Z" />
          <path
            d="M14 30.500c8 .5 17-1 22-8-9 0-14 7-22 8Z"
            fill="var(--color-background-surface)"
            opacity="0.45"
          />
          <path
            d="M30 34v12M36 33v13"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}
      {id === 'deep' && (
        <g fill="currentColor">
          <path d="M2 12c10 0 19 5 25 12 6-7 17-13 31-14-9 5-16 11-21 18l9 1.500c-6 5-16 6.500-23 3-4-2-6.500-5-8-9C11.500 19 7 15 2 12Z" />
          <path d="M46 29.500l7-.5-5.500 3.500Z" opacity="0.55" />
        </g>
      )}
    </svg>
  );
}

interface PanelProps {
  title: string;
  lead: string;
  onClose: () => void;
  isCloseShown: boolean;
  children: ReactNode;
}

function Panel({title, lead, onClose, isCloseShown, children}: PanelProps) {
  return (
    <div {...stylex.props(s.panel)}>
      <div {...stylex.props(s.panelHead)}>
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.h2)}>{title}</h2>
          <p {...stylex.props(s.lead)}>{lead}</p>
        </div>
        {isCloseShown && (
          <IconButton
            label="Close settings"
            variant="ghost"
            icon={<Icon icon={XIcon} size="sm" />}
            onClick={onClose}
          />
        )}
      </div>
      <div {...stylex.props(s.scroll)}>{children}</div>
    </div>
  );
}

interface ModelPanelProps {
  model: ModelId;
  effort: Effort;
  isWeb: boolean;
  onModel: (id: ModelId) => void;
  onEffort: (effort: Effort) => void;
  onWeb: (isOn: boolean) => void;
}

function ModelSettings({model, effort, isWeb, onModel, onEffort, onWeb}: ModelPanelProps) {
  const current = modelOf(model);
  const times = EFFORTS[effort].times;
  const level = EFFORT_IDS.indexOf(effort);
  return (
    <>
      <div role="radiogroup" aria-label="Model" {...stylex.props(s.models)}>
        {MODELS.map(item => {
          const isOn = item.id === model;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={isOn}
              {...stylex.props(s.model, isOn && s.modelOn)}
              onClick={() => onModel(item.id)}>
              <Bird id={item.id} isOn={isOn} />
              <span {...stylex.props(s.modelName)}>{item.name}</span>
              <span {...stylex.props(s.modelBest)}>{item.best}</span>
            </button>
          );
        })}
      </div>
      <h3 {...stylex.props(s.h3, s.gapTop)}>How hard it thinks</h3>
      <div role="radiogroup" aria-label="How hard it thinks" {...stylex.props(s.efforts)}>
        {EFFORT_IDS.map((id, i) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === effort}
            {...stylex.props(s.effort, id === effort && s.effortOn)}
            onClick={() => onEffort(id)}>
            <span
              {...stylex.props(
                s.effortBar,
                i === 0 && s.effortFirst,
                i === 2 && s.effortLast,
                i <= level && s.effortLit,
              )}
            />
            {EFFORTS[id].name}
          </button>
        ))}
      </div>
      <section aria-label="Example" {...stylex.props(s.sample)}>
        <p {...stylex.props(s.sampleAsk)}>“When did signups drop, and why?”</p>
        <p {...stylex.props(s.sampleText)}>{current.answer[effort]}</p>
        <div {...stylex.props(s.sampleEnd)}>
          <span>
            <span {...stylex.props(s.strong)}>{seconds(current.seconds * times)}</span>{' '}
            <span {...stylex.props(s.quiet)}>to answer</span>
          </span>
          <span>
            <span {...stylex.props(s.strong)}>{cents(current.cents * times)}</span>{' '}
            <span {...stylex.props(s.quiet)}>a message like this</span>
          </span>
        </div>
      </section>
      <div {...stylex.props(s.row)} style={{marginBlockStart: 8}}>
        <span {...stylex.props(s.rowText)}>
          <span {...stylex.props(s.rowName)}>Look things up on the web</span>
          <span {...stylex.props(s.rowNote)}>It says which pages it used</span>
        </span>
        <Switch label="Look things up on the web" isLabelHidden value={isWeb} onChange={onWeb} />
      </div>
    </>
  );
}

interface MemoryProps {
  facts: Fact[];
  isOn: boolean;
  onFacts: (facts: Fact[]) => void;
  onToggle: (isOn: boolean) => void;
}

function MemorySettings({facts, isOn, onFacts, onToggle}: MemoryProps) {
  const toast = useToast();
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState('');
  const save = () => {
    const text = draft.trim();
    if (text !== '') {
      onFacts(
        facts.map(fact => (fact.id === editing ? {...fact, text, from: 'Edited just now'} : fact)),
      );
    }
    setEditing(null);
  };
  const add = () => {
    const text = adding.trim();
    if (text === '') return;
    onFacts([
      {id: Math.max(0, ...facts.map(fact => fact.id)) + 1, text, from: 'Told by you just now'},
      ...facts,
    ]);
    setAdding('');
  };
  const forget = (fact: Fact) => {
    const was = facts;
    onFacts(facts.filter(other => other.id !== fact.id));
    toast({
      body: 'Forgotten',
      endContent: <Button label="Undo" size="sm" variant="ghost" onClick={() => onFacts(was)} />,
    });
  };
  return (
    <>
      <div {...stylex.props(s.row)}>
        <span {...stylex.props(s.rowText)}>
          <span {...stylex.props(s.rowName)}>Remember things between conversations</span>
          <span {...stylex.props(s.rowNote)}>
            {isOn ? 'It uses these in every new conversation' : 'Paused. Nothing below is used'}
          </span>
        </span>
        <Switch label="Remember things" isLabelHidden value={isOn} onChange={onToggle} />
      </div>
      <div {...stylex.props(s.addRow)}>
        <div {...stylex.props(s.grow)}>
          <TextInput
            label="Something to remember"
            isLabelHidden
            width="100%"
            placeholder="Something it should always know"
            value={adding}
            onChange={setAdding}
            onEnter={add}
          />
        </div>
        <Button label="Add" isDisabled={adding.trim() === ''} onClick={add} />
      </div>
      {facts.length === 0 ? (
        <EmptyState
          isCompact
          title="Nothing remembered"
          description="Add something above, or tell it in a conversation."
        />
      ) : (
        <ul {...stylex.props(s.rows, s.factRows)}>
          {facts.map(fact => (
            <li key={fact.id} {...stylex.props(s.row)}>
              {editing === fact.id ? (
                <>
                  <div {...stylex.props(s.grow)}>
                    <TextInput
                      label="Edit"
                      isLabelHidden
                      width="100%"
                      hasAutoFocus
                      value={draft}
                      onChange={setDraft}
                      onEnter={save}
                    />
                  </div>
                  <Button label="Save" variant="primary" onClick={save} />
                </>
              ) : (
                <>
                  <span {...stylex.props(s.rowText, !isOn && s.paused)}>
                    <span {...stylex.props(s.rowName)}>{fact.text}</span>
                    <span {...stylex.props(s.rowNote)}>{fact.from}</span>
                  </span>
                  <span {...stylex.props(s.rowEnd)}>
                    <IconButton
                      label={\`Edit: \${fact.text}\`}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={PencilIcon} size="sm" />}
                      onClick={() => {
                        setEditing(fact.id);
                        setDraft(fact.text);
                      }}
                    />
                    <IconButton
                      label={\`Forget: \${fact.text}\`}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={Trash2Icon} size="sm" />}
                      onClick={() => forget(fact)}
                    />
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface AlertsProps {
  alerts: Alert[];
  where: string;
  onAlerts: (alerts: Alert[]) => void;
  onWhere: (where: string) => void;
}

function AlertSettings({alerts, where, onAlerts, onWhere}: AlertsProps) {
  return (
    <>
      <div {...stylex.props(s.row)}>
        <span {...stylex.props(s.rowText)}>
          <span {...stylex.props(s.rowName)}>Send alerts to</span>
        </span>
        <Selector
          label="Send alerts to"
          isLabelHidden
          width={190}
          value={where}
          onChange={onWhere}
          options={[
            {value: 'phone', label: 'Your phone'},
            {value: 'email', label: 'ines@harborline.dev'},
            {value: 'slack', label: 'Slack, #assistant'},
          ]}
        />
      </div>
      <ul {...stylex.props(s.rows)}>
        {alerts.map(alert => (
          <li key={alert.id} {...stylex.props(s.row)}>
            <span {...stylex.props(s.rowText)}>
              <span {...stylex.props(s.rowName)}>{alert.name}</span>
              <span {...stylex.props(s.rowNote)}>{alert.note}</span>
            </span>
            <Switch
              label={alert.name}
              isLabelHidden
              value={alert.isOn}
              onChange={isOn =>
                onAlerts(alerts.map(other => (other.id === alert.id ? {...other, isOn} : other)))
              }
            />
          </li>
        ))}
      </ul>
    </>
  );
}

const INKS: Record<ModelId, string> = {
  deep: 'var(--st-ink-1)',
  steady: 'var(--st-ink-2)',
  quick: 'var(--st-ink-3)',
};

/** The month so far, where it is heading, and the limit across it. */
function MonthChart({limit, top}: {limit: number; top: number}) {
  const x = (day: number) => (day / MONTH_DAYS) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  let sum = 0;
  const points = SPENT.map((value, i) => {
    sum += value;
    return \`L\${x(i + 1)} \${y(sum)}\`;
  });
  const end = (sum / SPENT.length) * MONTH_DAYS;
  const isOver = end > limit;
  const line = {fill: 'none', strokeLinejoin: 'round', vectorEffect: 'non-scaling-stroke'} as const;
  const heading = isOver ? 'var(--st-bad)' : 'var(--color-accent)';
  return (
    <figure
      style={{margin: 0}}
      aria-label={\`\${dollars(sum)} so far, heading for \${dollars(end)}, limit \${dollars(limit)}\`}>
      <div {...stylex.props(s.chart)}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          {...stylex.props(s.chartSvg)}>
          <path
            d="M0 100H100"
            {...line}
            style={{stroke: 'var(--color-border-emphasized)', strokeWidth: 1}}
          />
          <path
            d={\`M0 100\${points.join('')}L\${x(SPENT.length)} 100Z\`}
            style={{fill: 'var(--color-accent)', opacity: 0.12}}
          />
          <path
            d={\`M0 \${y(limit)}H100\`}
            {...line}
            style={{stroke: 'var(--color-text-primary)', strokeWidth: 1.5}}
          />
          <path
            d={\`M\${x(SPENT.length)} \${y(sum)}L100 \${y(end)}\`}
            strokeDasharray="4 4"
            {...line}
            style={{stroke: heading, strokeWidth: 2}}
          />
          <path
            d={\`M0 100\${points.join('')}\`}
            {...line}
            style={{stroke: 'var(--color-accent)', strokeWidth: 2.4}}
          />
        </svg>
        <span {...stylex.props(s.chartTag)} style={{insetBlockStart: \`\${y(limit)}%\`}}>
          Limit {dollars(limit)}
        </span>
      </div>
      <div aria-hidden="true" {...stylex.props(s.chartAxis)}>
        <span>Jul 1</span>
        <span>Jul 16</span>
        <span>Jul 31</span>
      </div>
    </figure>
  );
}

function SpendingSettings({limit, onLimit}: {limit: number; onLimit: (limit: number) => void}) {
  const toast = useToast();
  const spent = SPENT.reduce((sum, value) => sum + value, 0);
  const end = (spent / SPENT.length) * MONTH_DAYS;
  const isOver = end > limit;
  const day = Math.min(MONTH_DAYS, Math.ceil((limit / spent) * SPENT.length));
  return (
    <>
      <div {...stylex.props(s.bigLine)}>
        {dollars(spent)}
        <span {...stylex.props(s.bigNote, s.quiet, isOver && s.bad)}>
          {spent >= limit
            ? 'The limit is reached. It waits until August 1.'
            : isOver
              ? \`At this pace it stops on July \${day}\`
              : \`Heading for \${dollars(end)} by July 31\`}
        </span>
      </div>
      <MonthChart limit={limit} top={1000} />
      <Slider
        label="Monthly limit"
        width="100%"
        min={300}
        max={900}
        step={25}
        value={limit}
        valueDisplay="text"
        formatValue={(value: number) => dollars(value)}
        onChange={(value: number) => onLimit(value)}
      />
      <h3 {...stylex.props(s.h3, s.gapTop)}>Where it went</h3>
      <div aria-hidden="true" {...stylex.props(s.splitBar)}>
        {BY_MODEL.map(part => (
          <span
            key={part.id}
            {...stylex.props(s.splitPart)}
            style={{flexGrow: part.share, flexBasis: 0, backgroundColor: INKS[part.id]}}
          />
        ))}
      </div>
      <div {...stylex.props(s.splitKey)}>
        {BY_MODEL.map(part => (
          <span key={part.id} {...stylex.props(s.splitItem)}>
            <span {...stylex.props(s.swatch)} style={{backgroundColor: INKS[part.id]}} />
            {modelOf(part.id).name}
            <span {...stylex.props(s.quiet)}>{dollars(spent * part.share)}</span>
          </span>
        ))}
      </div>
      <h3 {...stylex.props(s.h3, s.gapTop)}>Past bills</h3>
      <ul {...stylex.props(s.rows)}>
        {BILLS.map(bill => (
          <li key={bill.month} {...stylex.props(s.row, s.slim)}>
            <span {...stylex.props(s.grow)}>{bill.month}</span>
            <span style={{fontVariantNumeric: 'tabular-nums'}}>{dollars(bill.amount)}</span>
            <IconButton
              label={\`Download the \${bill.month} bill\`}
              size="sm"
              variant="ghost"
              icon={<Icon icon={DownloadIcon} size="sm" />}
              onClick={() => toast({body: \`\${bill.month} bill is in your downloads\`})}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

interface DeleteProps {
  facts: Fact[];
  onForgetAll: () => void;
  isLeaving: boolean;
  onLeave: (isLeaving: boolean) => void;
}

function DeleteSettings({facts, onForgetAll, isLeaving, onLeave}: DeleteProps) {
  const toast = useToast();
  const [typed, setTyped] = useState('');
  const isMatch = typed.trim().toLowerCase() === WORKSPACE;
  return (
    <>
      <div {...stylex.props(s.dangers)}>
        <div {...stylex.props(s.danger)} style={{paddingBlockStart: 2}}>
          <span {...stylex.props(s.dangerText)}>
            <span {...stylex.props(s.rowName)}>Take a copy</span>
            <span {...stylex.props(s.rowNote)}>1,284 conversations and 63 files, as one zip</span>
          </span>
          <Button
            label="Prepare a copy"
            onClick={() => toast({body: 'We will email you when the copy is ready'})}
          />
        </div>
        <div {...stylex.props(s.danger)}>
          <span {...stylex.props(s.dangerText)}>
            <span {...stylex.props(s.rowName)}>Forget everything</span>
            <span {...stylex.props(s.rowNote)}>
              {facts.length === 0
                ? 'It remembers nothing right now'
                : \`The \${facts.length} things it remembers. Conversations stay\`}
            </span>
          </span>
          <Button label="Forget everything" isDisabled={facts.length === 0} onClick={onForgetAll} />
        </div>
      </div>
      <section aria-label="Delete this workspace" {...stylex.props(s.goodbye)}>
        {isLeaving ? (
          <>
            <h3 {...stylex.props(s.h3)}>{WORKSPACE} will be deleted on August 21</h3>
            <p {...stylex.props(s.lead)}>
              Everyone keeps access until then. After that nothing can bring it back.
            </p>
            <div {...stylex.props(s.goodbyeRow)}>
              <Button
                label="Keep the workspace"
                variant="primary"
                icon={<Icon icon={UndoIcon} size="sm" />}
                onClick={() => {
                  onLeave(false);
                  setTyped('');
                }}
              />
            </div>
          </>
        ) : (
          <>
            <h3 {...stylex.props(s.h3)}>Delete this workspace</h3>
            <p {...stylex.props(s.lead)}>
              All 14 people lose it, along with every conversation and file. You have 30 days to
              change your mind.
            </p>
            <div {...stylex.props(s.goodbyeRow)}>
              <div {...stylex.props(s.goodbyeInput)}>
                <TextInput
                  label={\`Type \${WORKSPACE} to delete it\`}
                  width="100%"
                  value={typed}
                  onChange={setTyped}
                />
              </div>
              <Button
                label="Delete workspace"
                variant="destructive"
                isDisabled={!isMatch}
                onClick={() => onLeave(true)}
              />
            </div>
          </>
        )}
      </section>
    </>
  );
}

// ============= PAGE =============

const TAB_ICONS: Record<Exclude<SectionId, 'memory'>, typeof BellIcon> = {
  model: SparklesIcon,
  alerts: BellIcon,
  spending: CreditCardIcon,
  delete: Trash2Icon,
};

/** A page with a turned-down corner: something kept for later. */
function MemoryIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M3.5 2.500h9v11L8 10.700 3.500 13.500v-11Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function AiWorkspaceSettingsModalTemplate() {
  const isPhone = useMediaQuery('(max-width: 819.98px)');
  const toast = useToast();
  const title = useRef<HTMLParagraphElement>(null);
  const [isOpen, setIsOpen] = useState(true);
  /** Open on arrival, so the first time it is simply there. */
  const [isFirst, setIsFirst] = useState(true);
  const [section, setSection] = useState<SectionId>('model');
  const [model, setModel] = useState<ModelId>('steady');
  const [effort, setEffort] = useState<Effort>('medium');
  const [isWeb, setIsWeb] = useState(true);
  const [facts, setFacts] = useState(FACTS);
  const [isRemembering, setIsRemembering] = useState(true);
  const [alerts, setAlerts] = useState(ALERTS);
  const [where, setWhere] = useState('phone');
  const [limit, setLimit] = useState(575);
  const [isLeaving, setIsLeaving] = useState(false);
  const [reply, setReply] = useState('');
  const [sent, setSent] = useState<string[]>([]);

  // Starts reading at the title rather than ringing the first section.
  useEffect(() => {
    if (!isOpen) return undefined;
    const frame = requestAnimationFrame(() => title.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const leads: Record<SectionId, string> = {
    model: \`Everyone in \${WORKSPACE} starts with this. Anyone can switch for one conversation.\`,
    memory: \`\${facts.length} things it knows about how \${WORKSPACE} works.\`,
    alerts: 'It works on its own for a while. This is how you hear from it.',
    spending: 'July so far, for all 14 people.',
    delete: \`Copy, clear, or close \${WORKSPACE}.\`,
  };
  const send = () => {
    if (reply.trim() === '') return;
    setSent([...sent, reply.trim()]);
    setReply('');
  };
  const change = (next: boolean) => {
    setIsOpen(next);
    setIsFirst(false);
  };
  const close = () => change(false);
  const current = modelOf(model);

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <Mark />
              <div {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={2} maxLines={1}>
                  Aviary
                </Heading>
              </div>
              <IconButton
                label="Settings"
                tooltip="Settings"
                variant="ghost"
                icon={<Icon icon={SettingsIcon} size="sm" />}
                onClick={() => change(true)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Conversation">
            <div {...stylex.props(s.talk)}>
              <h1 style={{position: 'absolute', clipPath: 'inset(50%)', width: 1, height: 1}}>
                Signups on Tuesday
              </h1>
              <span {...stylex.props(s.ask)}>When did signups drop, and why?</span>
              <p {...stylex.props(s.reply)}>{current.answer[effort]}</p>
              <span {...stylex.props(s.ask)}>
                Thanks. Can you write to the people who got stuck and say sorry?
              </span>
              <p {...stylex.props(s.reply)}>
                Here is a draft. It names the problem, says it is fixed, and gives them a link that
                skips the parts they already filled in. Do you want me to send it to you first?
              </p>
              {sent.map((message, i) => (
                <Fragment key={i}>
                  <span {...stylex.props(s.ask)}>{message}</span>
                  <p {...stylex.props(s.reply)}>
                    Got it. I will do that next and tell you when it is done.
                  </p>
                </Fragment>
              ))}
              <div {...stylex.props(s.composer)}>
                <input
                  aria-label="Reply"
                  placeholder="Reply"
                  value={reply}
                  {...stylex.props(s.composerInput)}
                  onChange={event => setReply(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') send();
                  }}
                />
                <span {...stylex.props(s.composerModel)}>
                  {current.name}, {EFFORTS[effort].name.toLowerCase()}
                </span>
                <IconButton
                  label="Send"
                  variant="primary"
                  isDisabled={reply.trim() === ''}
                  icon={<Icon icon={ArrowUpIcon} size="sm" />}
                  onClick={send}
                />
              </div>
            </div>
          </LayoutContent>
        }
      />
      <Dialog
        isOpen={isOpen}
        onOpenChange={change}
        style={isFirst ? {animation: 'none', transition: 'none'} : undefined}
        width={920}
        maxHeight="none"
        variant={isPhone ? 'fullscreen' : 'standard'}
        padding={0}
        aria-label="Settings">
        <div {...stylex.props(s.shell)}>
          <div {...stylex.props(s.side)}>
            <div {...stylex.props(s.sideHead)}>
              <p ref={title} tabIndex={-1} {...stylex.props(s.sideTitle, s.grow)}>
                Settings
              </p>
              {isPhone && (
                <IconButton
                  label="Close settings"
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={XIcon} size="sm" />}
                  onClick={close}
                />
              )}
            </div>
            <nav aria-label="Settings" {...stylex.props(s.tabs)}>
              {SECTIONS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  aria-current={section === item.id ? 'page' : undefined}
                  {...stylex.props(
                    s.tab,
                    section === item.id && s.tabOn,
                    item.id === 'delete' && s.tabBad,
                  )}
                  onClick={() => setSection(item.id)}>
                  {item.id === 'memory' ? (
                    <MemoryIcon />
                  ) : (
                    <Icon icon={TAB_ICONS[item.id]} size="sm" color="inherit" />
                  )}
                  {item.name}
                </button>
              ))}
            </nav>
          </div>
          <Panel
            key={section}
            title={SECTIONS.find(item => item.id === section)?.name ?? ''}
            lead={leads[section]}
            onClose={close}
            isCloseShown={!isPhone}>
            {section === 'model' && (
              <ModelSettings
                model={model}
                effort={effort}
                isWeb={isWeb}
                onModel={setModel}
                onEffort={setEffort}
                onWeb={setIsWeb}
              />
            )}
            {section === 'memory' && (
              <MemorySettings
                facts={facts}
                isOn={isRemembering}
                onFacts={setFacts}
                onToggle={setIsRemembering}
              />
            )}
            {section === 'alerts' && (
              <AlertSettings
                alerts={alerts}
                where={where}
                onAlerts={setAlerts}
                onWhere={setWhere}
              />
            )}
            {section === 'spending' && <SpendingSettings limit={limit} onLimit={setLimit} />}
            {section === 'delete' && (
              <DeleteSettings
                facts={facts}
                isLeaving={isLeaving}
                onLeave={setIsLeaving}
                onForgetAll={() => {
                  const was = facts;
                  setFacts([]);
                  toast({
                    body: 'Everything is forgotten',
                    endContent: (
                      <Button
                        label="Undo"
                        size="sm"
                        variant="ghost"
                        onClick={() => setFacts(was)}
                      />
                    ),
                  });
                }}
              />
            )}
          </Panel>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};