var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Quick settings for an AI assistant ("Tern"), shown beside the answer they change.
 *
 * Frame: top bar (56px) | conversation | settings panel (372px) hung from the
 * gear. Every control owns one visible part of the answer:
 *   model        which paragraphs the answer has
 *   effort       how many steps it worked through, and the time and price
 *   temperature  which word finishes a sentence
 *   permissions  whether each action runs or waits for you
 * Hover or focus a control and a line marks the part it owns.
 *
 * Responsive contract:
 * - >=900px: the panel floats at the end edge and the conversation makes room.
 * - <900px: the panel docks to the bottom half and scrolls by itself, so the
 *   answer stays in view. Changing a control scrolls its part into view.
 *
 * Container policy: the panel is the only raised surface. Actions in the
 * answer are rows in one outlined group.
 *
 * Fixture policy: fixed answers, prices and word scores. Word odds are computed
 * from those scores, never drawn at random.
 */

import {useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpIcon, CheckIcon, FilePenLineIcon, SettingsIcon, SquareTerminalIcon, XIcon} from 'lucide-react';

// ============= SETTINGS =============

type ModelId = 'swift' | 'core' | 'deep';
type Access = 'ask' | 'edits' | 'full';
type Part = 'model' | 'effort' | 'temperature' | 'access';

interface Settings {
  model: ModelId;
  effort: number;
  temperature: number;
  access: Access;
}

const MODELS: {id: ModelId; name: string; note: string; pace: number; rate: number}[] = [
  {id: 'swift', name: 'Tern Swift', note: 'Quick answers', pace: 0.4, rate: 0.3},
  {id: 'core', name: 'Tern Core', note: 'Everyday work', pace: 1, rate: 1},
  {id: 'deep', name: 'Tern Deep', note: 'Hard problems', pace: 2.2, rate: 3.5},
];

const EFFORTS = [
  {name: 'Low', seconds: 4, price: 0.01},
  {name: 'Medium', seconds: 10, price: 0.03},
  {name: 'High', seconds: 24, price: 0.07},
  {name: 'Extra high', seconds: 52, price: 0.15},
  {name: 'Max', seconds: 110, price: 0.32},
];

const ACCESS: {id: Access; name: string; rule: string}[] = [
  {id: 'ask', name: 'Ask first', rule: 'Reads files. Asks before it edits or runs anything.'},
  {id: 'edits', name: 'Edit files', rule: 'Edits files on its own. Asks before it runs commands.'},
  {id: 'full', name: 'Full access', rule: 'Edits files and runs commands without asking.'},
];

const FACTORY: Settings = {model: 'core', effort: 1, temperature: 0.4, access: 'ask'};
const START: Settings = {model: 'core', effort: 2, temperature: 0.7, access: 'edits'};

const isSame = (a: Settings, b: Settings) => a.model === b.model && a.effort === b.effort && a.temperature === b.temperature && a.access === b.access;

// ============= THE ANSWER =============

const STEPS = [
  {label: 'Read the deploy log for 14:00 to 14:10', found: '1 deploy'},
  {label: 'Compared response times before and after', found: '240 ms to 1.9 s'},
  {label: 'Opened the 20 slowest traces', found: 'Same call in all 20'},
  {label: 'Ruled out traffic, database and region', found: '3 checks'},
  {label: 'Replayed an hour of traffic on the old build', found: '238 ms'},
];

/** Endings for one sentence, with the score the model gives each. */
const WORDS = [
  {text: 'slow', score: 3.2},
  {text: 'the bottleneck', score: 2.9},
  {text: 'never cached', score: 2.4},
  {text: 'a traffic jam', score: 1.5},
  {text: 'wading through syrup', score: 0.7},
];

/** Softmax. Low temperature sharpens the odds, high temperature levels them. */
function odds(temperature: number) {
  const heat = Math.max(temperature, 0.05);
  const weights = WORDS.map(word => Math.exp((word.score - WORDS[0].score) / heat));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map(weight => weight / total);
}

/** The same draw every time, so a word changes only when its odds do. */
const DRAW = 0.88;
function pickWord(chances: number[]) {
  let sum = 0;
  const index = chances.findIndex(chance => (sum += chance) >= DRAW);
  return Math.max(0, index);
}

const ACTIONS = [
  {id: 'edit', icon: FilePenLineIcon, label: 'Pin pricing-api to build 881', code: 'deploy/pricing.yaml', done: 'Edited', isFree: (access: Access) => access !== 'ask'},
  {id: 'run', icon: SquareTerminalIcon, label: 'Roll back the running release', code: 'kubectl rollout undo deploy/pricing-api', done: 'Ran in 6 s', isFree: (access: Access) => access === 'full'},
];

const clock = (seconds: number) => (seconds < 60 ? \`\${Math.max(1, Math.round(seconds))} s\` : seconds < 120 ? \`1 min \${Math.round(seconds % 60)} s\` : \`\${Math.round(seconds / 60)} min\`);
const costs = (settings: Settings) => {
  const model = MODELS.find(item => item.id === settings.model) ?? MODELS[1];
  const effort = EFFORTS[settings.effort];
  return {seconds: effort.seconds * model.pace, price: effort.price * model.rate};
};

// ============= STYLES =============

const NARROW = '@media (max-width: 899px)';
const PHONE = '@media (max-width: 599px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const FOCUS = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};
const EASE = 'cubic-bezier(0.24, 1, 0.4, 1)';

/** Sea teal is Tern's voice. Amber only ever means "waiting for you". */
const theme = {
  '--color-accent': 'light-dark(#0C6A6B, #74CFCB)',
  '--color-text-accent': 'light-dark(#0A5859, #93DEDA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06282A)',
  '--color-accent-muted': 'light-dark(rgba(12, 106, 107, 0.10), rgba(116, 207, 203, 0.16))',
  '--color-background-body': 'light-dark(#F1F4F4, #0F1314)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191E1F)',
  '--color-background-card': 'light-dark(#FFFFFF, #191E1F)',
  '--color-background-popover': 'light-dark(#FFFFFF, #283132)',
  '--color-text-secondary': 'light-dark(#546264, #A3AFB0)',
  '--color-icon-secondary': 'light-dark(#546264, #A3AFB0)',
  '--color-border-emphasized': 'light-dark(#CBD5D5, #3C4748)',
  '--t-turn': 'light-dark(#E1E8E8, #232A2B)',
  '--t-idle': 'light-dark(#D3DBDB, #394344)',
  '--t-wait': 'light-dark(#8A5300, #F0BE6A)',
  '--t-wait-wash': 'light-dark(rgba(214, 140, 20, 0.12), rgba(240, 190, 106, 0.13))',
  '--t-bad': 'light-dark(#A93226, #F39A8C)',
  '--t-shadow': 'light-dark(rgba(16, 44, 46, 0.14), rgba(0, 0, 0, 0.5))',
} as CSSProperties;

const drop = stylex.keyframes({from: {opacity: 0, transform: 'translateY(-8px) scale(0.985)'}, to: {opacity: 1, transform: 'none'}});
const settle = stylex.keyframes({from: {opacity: 0, transform: 'translateY(4px)'}, to: {opacity: 1, transform: 'none'}});
const wash = stylex.keyframes({from: {backgroundColor: 'var(--color-accent-muted)'}, to: {backgroundColor: 'transparent'}});

const s = stylex.create({
  root: {position: 'relative', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: '0.875rem', lineHeight: '20px'},
  tap: {appearance: 'none', borderWidth: 0, padding: 0, margin: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', textAlign: 'start', cursor: 'pointer', outline: FOCUS, outlineOffset: 2},
  grow: {flexGrow: 1, minWidth: 0},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  hidden: {position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', borderWidth: 0},

  bar: {display: 'flex', alignItems: 'center', gap: 10, height: 56, paddingInlineStart: {default: 20, [PHONE]: 16}, paddingInlineEnd: {default: 16, [PHONE]: 12}},
  mark: {width: 26, height: 26, flexShrink: 0},

  // ---- conversation ----
  stage: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, boxSizing: 'border-box', transitionProperty: 'padding', transitionDuration: '240ms', transitionTimingFunction: EASE},
  stageOpen: {paddingInlineEnd: {default: 388, [NARROW]: 0}, paddingBottom: {default: 0, [NARROW]: '54dvh'}},
  log: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingBlock: {default: 24, [NARROW]: 8}, scrollPaddingBlock: 24, outline: 'none'},
  column: {width: '100%', maxWidth: 728, marginInline: 'auto', paddingInline: {default: 24, [PHONE]: 16}, boxSizing: 'border-box'},
  turns: {display: 'flex', flexDirection: 'column', gap: 14},
  you: {alignSelf: 'flex-end', maxWidth: '84%', paddingBlock: 10, paddingInline: 15, borderRadius: 18, borderEndEndRadius: 6, backgroundColor: 'var(--t-turn)', fontSize: '0.9375rem', lineHeight: '23px', textWrap: 'pretty', overflowWrap: 'anywhere'},
  part: {position: 'relative', borderRadius: 18, marginInline: -10, paddingInline: 10, paddingBlock: 6},
  partOn: {backgroundColor: 'var(--color-accent-muted)'},
  flash: {animationName: {default: wash, [CALM]: 'none'}, animationDuration: '900ms', animationTimingFunction: 'ease-out'},
  prose: {margin: 0, fontSize: '0.9375rem', lineHeight: '25px', textWrap: 'pretty'},
  proseNext: {marginTop: 12},
  ending: {fontWeight: 600, color: 'var(--color-text-accent)', textDecorationLine: 'underline', textDecorationThickness: 1.5, textUnderlineOffset: 4, textDecorationColor: 'var(--color-accent)'},

  // ---- worked-through steps ----
  steps: {listStyle: 'none', margin: 0, padding: 0},
  step: {position: 'relative', display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center', minHeight: 30, animationName: {default: settle, [CALM]: 'none'}, animationDuration: '220ms', animationTimingFunction: EASE},
  stepMark: {display: 'grid', placeItems: 'center', width: 16, height: 16, color: 'var(--color-accent)'},
  stepFound: {display: {default: 'block', [PHONE]: 'none'}},
  worked: {display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4, fontVariantNumeric: 'tabular-nums'},

  // ---- actions ----
  actions: {borderRadius: 14, overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)'},
  action: {display: 'grid', gridTemplateColumns: {default: '20px minmax(0, 1fr) auto', [PHONE]: '20px minmax(0, 1fr)'}, alignItems: 'center', columnGap: 12, rowGap: 10, minHeight: 60, paddingInline: 14, paddingBlock: 10, boxSizing: 'border-box'},
  actionNext: {borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  actionWait: {backgroundColor: 'var(--t-wait-wash)'},
  actionIcon: {display: 'grid', placeItems: 'center', color: 'var(--color-text-secondary)'},
  code: {display: 'block', fontFamily: 'var(--font-family-code)', fontSize: '0.75rem', lineHeight: '18px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  verdict: {display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', gridColumn: {default: 'auto', [PHONE]: '2'}},
  good: {color: 'var(--color-text-accent)'},
  tally: {display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 2},

  // ---- composer ----
  dock: {paddingBottom: 16, paddingTop: 4, display: {default: 'block'}},
  dockCovered: {display: {default: 'block', [NARROW]: 'none'}},
  composer: {display: 'flex', alignItems: 'center', gap: 8, minHeight: 52, paddingInlineStart: 18, paddingInlineEnd: 8, borderRadius: 26, backgroundColor: 'var(--color-background-surface)', boxShadow: {default: '0 0 0 1px var(--color-border-emphasized)', ':has(input:focus)': '0 0 0 1.5px var(--color-accent)'}},
  field: {flexGrow: 1, minWidth: 0, height: 36, borderWidth: 0, outline: 'none', padding: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: '1rem', '::placeholder': {color: 'var(--color-text-secondary)'}},
  send: {display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: 'var(--radius-full)', color: 'var(--color-on-accent)', backgroundColor: 'var(--color-accent)', opacity: {default: 1, ':disabled': 0.35}, cursor: {default: 'pointer', ':disabled': 'default'}},
  using: {display: 'block', marginInline: 'auto', marginTop: 8, paddingInline: 8, borderRadius: 6, color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'}},

  // ---- panel ----
  panel: {
    position: 'absolute',
    zIndex: 3,
    display: 'flex',
    flexDirection: 'column',
    top: {default: 56, [NARROW]: 'auto'},
    bottom: {default: 'auto', [NARROW]: 0},
    insetInlineEnd: {default: 16, [NARROW]: 0},
    width: {default: 372, [NARROW]: '100%'},
    maxHeight: {default: 'calc(100dvh - 72px)', [NARROW]: '54dvh'},
    height: {default: 'auto', [NARROW]: '54dvh'},
    borderRadius: 20,
    borderEndStartRadius: {default: 20, [NARROW]: 0},
    borderEndEndRadius: {default: 20, [NARROW]: 0},
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '0 0 0 1px var(--color-border-emphasized), 0 16px 48px var(--t-shadow)',
    transformOrigin: 'top right',
    animationName: {default: drop, [CALM]: 'none'},
    animationDuration: '200ms',
    animationTimingFunction: EASE,
    overflow: 'hidden',
  },
  panelHead: {display: 'flex', alignItems: 'center', gap: 8, height: 52, flexShrink: 0, paddingInlineStart: 20, paddingInlineEnd: 12},
  panelBody: {flexGrow: 1, minHeight: 0, overflowY: 'auto', paddingInline: 12, paddingBottom: 12},
  section: {paddingInline: 8, paddingBlock: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', margin: 0, borderInlineWidth: 0, borderBottomWidth: 0, minWidth: 0},
  sectionFirst: {borderTopWidth: 0, paddingTop: 0},
  legend: {display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, width: '100%', padding: 0, marginBottom: 8},
  name: {fontWeight: 600},
  figure: {fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-accent)', fontWeight: 600},

  // model
  model: {position: 'relative', display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', alignItems: 'center', columnGap: 10, minHeight: 36, marginInline: -8, paddingInline: 8, borderRadius: 10, cursor: 'pointer', backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'}, outline: {default: 'none', ':has(:focus-visible)': '2px solid var(--color-accent)'}, outlineOffset: -2},
  modelOn: {backgroundColor: 'var(--color-accent-muted)'},
  radio: {display: 'grid', placeItems: 'center', width: 16, height: 16, borderRadius: 8, boxShadow: 'inset 0 0 0 1.5px var(--color-text-secondary)', color: 'var(--color-on-accent)'},
  radioOn: {backgroundColor: 'var(--color-accent)', boxShadow: 'none'},

  // effort
  bars: {display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4, alignItems: 'end'},
  barTap: {position: 'relative', display: 'flex', alignItems: 'flex-end', height: 38, cursor: 'pointer', borderRadius: 6, outline: {default: 'none', ':has(:focus-visible)': '2px solid var(--color-accent)'}, outlineOffset: 2},
  barFill: {width: '100%', borderRadius: 5, backgroundColor: 'var(--t-idle)', transitionProperty: 'background-color', transitionDuration: '140ms'},
  barOn: {backgroundColor: 'var(--color-accent)'},
  tall: (height: number) => ({height}),
  ends: {display: 'flex', justifyContent: 'space-between', marginTop: 4},

  // temperature
  caption: {marginTop: 8},
  words: {listStyle: 'none', margin: 0, marginTop: 2, padding: 0},
  word: {display: 'grid', gridTemplateColumns: '132px minmax(0, 1fr) 36px', alignItems: 'center', columnGap: 10, height: 22, fontSize: '0.8125rem', lineHeight: '18px', color: 'var(--color-text-secondary)'},
  wordOn: {color: 'var(--color-text-primary)', fontWeight: 600},
  track: {height: 6, borderRadius: 3, backgroundColor: 'var(--t-idle)', overflow: 'hidden'},
  chance: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--color-text-secondary)', transitionProperty: 'width', transitionDuration: {default: '200ms', [CALM]: '0ms'}, transitionTimingFunction: EASE},
  chanceOn: {backgroundColor: 'var(--color-accent)'},
  wide: (width: string) => ({width}),
  end: {textAlign: 'end', fontVariantNumeric: 'tabular-nums'},

  rule: {margin: 0, marginTop: 8, minHeight: 18},
  ruleHot: {color: 'var(--t-bad)'},

  sandbox: {display: 'flex', alignItems: 'center', gap: 10, minHeight: 32},
  dot: {width: 8, height: 8, borderRadius: 4, flexShrink: 0, backgroundColor: 'var(--color-accent)'},
  footTools: {display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0},
  foot: {display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, minHeight: 56, paddingInlineStart: 20, paddingInlineEnd: 12, borderTopWidth: 1, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},

  // ---- reset dialog ----
  reset: {display: 'flex', flexDirection: 'column', gap: 16, padding: 24},
  losses: {margin: 0, paddingInlineStart: 18, display: 'flex', flexDirection: 'column', gap: 4},
  resetFoot: {display: 'flex', justifyContent: 'flex-end', gap: 8},
});

// ============= PIECES =============

function Tap({xstyle, ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {xstyle?: stylex.StyleXStyles}) {
  return <button type="button" {...props} {...stylex.props(s.tap, xstyle)} />;
}

/** A tern on the wing. */
function TernMark() {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" {...stylex.props(s.mark)}>
      <path d="M1.5 9.2c5.2-1.6 8.6-.4 11.3 3.6 1.7-5.2 5.6-8.6 11.7-9.3-3.6 2.4-5.7 5.3-6.4 8.9-.8 4.1-3 6.6-6.9 7.6l-6.4 3 3.4-4.7c.9-1.4 1-2.7.3-4C7.400 12 5.200 10.200 1.500 9.200Z" style={{fill: 'var(--color-accent)'}} />
    </svg>
  );
}

/** One part of the answer. Marked while its control is hovered or focused. */
function Owned({part, active, stamp, children}: {part: Part; active: Part | null; stamp: string; children: ReactNode}) {
  const isOn = active === part;
  return (
    <div data-part={part} {...stylex.props(s.part, isOn && s.partOn)}>
      <div key={stamp} {...stylex.props(s.flash)} style={{borderRadius: 6}}>
        {children}
      </div>
    </div>
  );
}

function Answer({settings, active, decided, onDecide}: {settings: Settings; active: Part | null; decided: Record<string, 'yes' | 'no'>; onDecide: (id: string, value: 'yes' | 'no') => void}) {
  const {seconds, price} = costs(settings);
  const chances = odds(settings.temperature);
  const ending = WORDS[pickWord(chances)].text;
  const steps = STEPS.slice(0, settings.effort + 1);
  const isDeep = settings.model === 'deep';
  const saysWhy = settings.model !== 'swift';
  return (
    <>
      <Owned part="effort" active={active} stamp={\`e\${settings.effort}\`}>
        <div {...stylex.props(s.worked)}>
          <span {...stylex.props(s.name)}>Worked for {clock(seconds)}</span>
          <span {...stylex.props(s.small)}>\${price < 0.01 ? price.toFixed(3) : price.toFixed(2)}</span>
        </div>
        <ol {...stylex.props(s.steps)}>
          {steps.map(step => (
            <li key={step.label} {...stylex.props(s.step)}>
              <span {...stylex.props(s.stepMark)}>
                <Icon icon={CheckIcon} size="sm" color="inherit" />
              </span>
              <span>{step.label}</span>
              <span {...stylex.props(s.small, s.stepFound)}>{step.found}</span>
            </li>
          ))}
        </ol>
      </Owned>

      <div>
        <Owned part="temperature" active={active} stamp={ending}>
          <p {...stylex.props(s.prose)}>
            The 14:02 deploy of pricing-api added a second tax lookup to every cart, and that lookup is <span {...stylex.props(s.ending)}>{ending}</span>. Going back to build 881 fixes it.
          </p>
        </Owned>
        <Owned part="model" active={active} stamp={settings.model}>
          {saysWhy ? (
            <p {...stylex.props(s.prose)}>Checkout went from 240 ms to 1.9 s within three minutes. Only carts that ship to more than one region are affected, about one in five.</p>
          ) : (
            <p {...stylex.props(s.prose, s.quiet)}>Swift stops here. Core and Deep explain who is affected.</p>
          )}
          {isDeep && (
            <p {...stylex.props(s.prose, s.proseNext)}>You can also keep the release. Remembering each region’s tax rate for ten minutes brings checkout back to about 260 ms, and you keep the new tax rules that shipped with it.</p>
          )}
        </Owned>
      </div>

      <Owned part="access" active={active} stamp={settings.access}>
        <div {...stylex.props(s.actions)} role="group" aria-label="Actions">
          {ACTIONS.map((action, i) => {
            const answer = decided[action.id];
            const isDone = action.isFree(settings.access) || answer === 'yes';
            const isWaiting = !isDone && answer !== 'no';
            return (
              <div key={action.id} {...stylex.props(s.action, i > 0 && s.actionNext, isWaiting && s.actionWait)}>
                <span {...stylex.props(s.actionIcon)}>
                  <Icon icon={action.icon} size="sm" color="inherit" />
                </span>
                <span {...stylex.props(s.grow)}>
                  {action.label}
                  <span {...stylex.props(s.code)} title={action.code}>
                    {action.code}
                  </span>
                </span>
                <span {...stylex.props(s.verdict, isDone && s.good, answer === 'no' && !isDone && s.quiet)}>
                  {isDone ? (
                    <>
                      <Icon icon={CheckIcon} size="sm" color="inherit" />
                      {action.done}
                    </>
                  ) : isWaiting ? (
                    <>
                      <Button label="Skip" size="sm" variant="ghost" onClick={() => onDecide(action.id, 'no')} />
                      <Button label="Allow" size="sm" variant="primary" onClick={() => onDecide(action.id, 'yes')} />
                    </>
                  ) : (
                    'Skipped'
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </Owned>
    </>
  );
}

function EffortBars({value, onChange}: {value: number; onChange: (value: number) => void}) {
  return (
    <div role="radiogroup" aria-label="Effort">
      <div {...stylex.props(s.bars)}>
        {EFFORTS.map((effort, i) => (
          <label key={effort.name} title={effort.name} {...stylex.props(s.barTap)}>
            <input type="radio" name="effort" checked={value === i} onChange={() => onChange(i)} aria-label={effort.name} {...stylex.props(s.hidden)} />
            <span {...stylex.props(s.barFill, s.tall(10 + i * 7), i <= value && s.barOn)} />
          </label>
        ))}
      </div>
      <div {...stylex.props(s.ends, s.small)} aria-hidden="true">
        <span>Faster</span>
        <span>More careful</span>
      </div>
    </div>
  );
}

function WordOdds({temperature}: {temperature: number}) {
  const chances = odds(temperature);
  const picked = pickWord(chances);
  return (
    <ul {...stylex.props(s.words)} aria-label="Odds for the next words">
      {WORDS.map((word, i) => (
        <li key={word.text} {...stylex.props(s.word, i === picked && s.wordOn)}>
          <span>{word.text}</span>
          <span {...stylex.props(s.track)}>
            <span {...stylex.props(s.chance, i === picked && s.chanceOn, s.wide(\`\${Math.round(chances[i] * 100)}%\`))} />
          </span>
          <span {...stylex.props(s.end)}>{Math.round(chances[i] * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}

function ResetDialog({isOpen, onClose, onReset}: {isOpen: boolean; onClose: () => void; onReset: () => void}) {
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [isOpen]);
  const isReady = typed.trim().toUpperCase() === 'RESET';
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={440} padding={0} purpose="form" aria-label="Reset the sandbox">
      <div {...stylex.props(s.reset)}>
        <Heading level={3}>Reset the sandbox?</Heading>
        <div>
          Tern starts again on a clean machine. This deletes:
          <ul {...stylex.props(s.losses)} style={{marginTop: 8}}>
            <li>3 files you have not committed</li>
            <li>2 running processes</li>
            <li>Installed packages, 1.4 GB</li>
          </ul>
        </div>
        <span {...stylex.props(s.quiet)}>Your messages and committed work stay. You cannot undo a reset.</span>
        <TextInput label="Type RESET to confirm" value={typed} onChange={setTyped} autoComplete="off" onEnter={() => isReady && onReset()} />
        <div {...stylex.props(s.resetFoot)}>
          <Button label="Cancel" variant="ghost" onClick={onClose} />
          <Button label="Reset sandbox" variant="destructive" isDisabled={!isReady} onClick={onReset} />
        </div>
      </div>
    </Dialog>
  );
}

// ============= PAGE =============

interface Turn {
  id: number;
  who: 'you' | 'tern';
  text: string;
}

export default function AiChatQuickSettings() {
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [settings, setSettings] = useState(START);
  const [saved, setSaved] = useState(FACTORY);
  const [isOpen, setOpen] = useState(true);
  const [active, setActive] = useState<Part | null>(null);
  const [decided, setDecided] = useState<Record<string, 'yes' | 'no'>>({});
  const [sandbox, setSandbox] = useState<'ready' | 'restarting' | 'syncing' | 'resetting'>('ready');
  const [sandboxNote, setSandboxNote] = useState('Running for 2 h');
  const [isResetting, setResetting] = useState(false);
  const [draft, setDraft] = useState('');
  const [more, setMore] = useState<Turn[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const gear = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(timer => window.clearTimeout(timer)), []);
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  const show = (part: Part) => {
    const target = log.current?.querySelector(\`[data-part="\${part}"]\`);
    if (isNarrow && target) {
      target.scrollIntoView({block: 'center', behavior: 'smooth'});
    }
  };
  const change = (part: Part, next: Partial<Settings>) => {
    setSettings({...settings, ...next});
    if (part === 'access') {
      setDecided({});
    }
    show(part);
  };
  const close = () => {
    setOpen(false);
    setActive(null);
    gear.current?.focus();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ',' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (more.length > 0) {
      log.current?.scrollTo({top: log.current.scrollHeight, behavior: 'smooth'});
    }
  }, [more.length]);

  const model = MODELS.find(item => item.id === settings.model) ?? MODELS[1];
  const access = ACCESS.find(item => item.id === settings.access) ?? ACCESS[0];
  const now = costs(settings);
  const base = costs(saved);
  const gap = Math.round(now.seconds - base.seconds);
  const isDefault = isSame(settings, saved);

  const work = (state: 'restarting' | 'syncing' | 'resetting', note: string, ms: number) => {
    setSandbox(state);
    later(() => {
      setSandbox('ready');
      setSandboxNote(note);
    }, ms);
  };
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setMore(turns => [...turns, {id: turns.length, who: 'you', text}]);
    const reply = {ask: 'I will read what I need, then ask before I change anything.', edits: 'I will make the edits now and ask before I run anything.', full: 'I will make the changes and run them now.'}[settings.access];
    later(() => setMore(turns => [...turns, {id: turns.length, who: 'tern', text: \`On it. This should take about \${clock(now.seconds)}. \${reply}\`}]), 700);
  };

  /** Hover and keyboard focus both mark the part of the answer a control owns. */
  const marks = (part: Part) => ({
    onPointerEnter: () => setActive(part),
    onPointerLeave: () => setActive(null),
    onFocus: () => setActive(part),
    onBlur: () => setActive(null),
  });

  return (
    <div {...stylex.props(s.root)} style={theme}>
      <Layout
        height="fill"
        header={
          <LayoutHeader padding={0} hasDivider={false}>
            <div {...stylex.props(s.bar)}>
              <TernMark />
              <span {...stylex.props(s.grow)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Slow checkout at 14:05
                </Heading>
              </span>
              <IconButton
                ref={gear}
                label="Quick settings"
                tooltip="Quick settings"
                variant={isOpen ? 'secondary' : 'ghost'}
                icon={<Icon icon={SettingsIcon} size="sm" />}
                aria-expanded={isOpen}
                aria-controls="quick-settings"
                onClick={() => (isOpen ? close() : setOpen(true))}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <div {...stylex.props(s.stage, isOpen && s.stageOpen)}>
              <div ref={log} role="log" aria-label="Conversation" tabIndex={0} {...stylex.props(s.log)}>
                <div {...stylex.props(s.column, s.turns)}>
                  <div {...stylex.props(s.you)}>Checkout got slow at 14:05. What changed, and can you undo it?</div>
                  <Answer settings={settings} active={active} decided={decided} onDecide={(id, value) => setDecided({...decided, [id]: value})} />
                  {more.map(turn => (
                    <div key={turn.id} {...stylex.props(turn.who === 'you' ? s.you : s.prose)}>
                      {turn.text}
                    </div>
                  ))}
                </div>
              </div>
              <div {...stylex.props(s.dock, isOpen && s.dockCovered)}>
                <div {...stylex.props(s.column)}>
                  <form
                    {...stylex.props(s.composer)}
                    onSubmit={event => {
                      event.preventDefault();
                      send();
                    }}>
                    <input aria-label="Message Tern" placeholder="Reply to Tern" value={draft} onChange={event => setDraft(event.target.value)} {...stylex.props(s.field)} />
                    <button type="submit" aria-label="Send" disabled={draft.trim() === ''} {...stylex.props(s.tap, s.send)}>
                      <Icon icon={ArrowUpIcon} size="sm" color="inherit" />
                    </button>
                  </form>
                  <Tap xstyle={[s.small, s.using]} onClick={() => setOpen(true)}>
                    {model.name}, {EFFORTS[settings.effort].name.toLowerCase()} effort, {access.name.toLowerCase()}
                  </Tap>
                </div>
              </div>
            </div>
          </LayoutContent>
        }
      />

      {isOpen && (
        <section
          id="quick-settings"
          aria-label="Quick settings"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              close();
            }
          }}
          {...stylex.props(s.panel)}>
          <div {...stylex.props(s.panelHead)}>
            <span {...stylex.props(s.grow)}>
              <Heading level={4} accessibilityLevel={2}>
                Settings for this chat
              </Heading>
            </span>
            <IconButton label="Close settings" size="sm" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={close} />
          </div>

          <div {...stylex.props(s.panelBody)}>
            <fieldset {...stylex.props(s.section, s.sectionFirst)} {...marks('model')}>
              <legend {...stylex.props(s.hidden)}>Model</legend>
              {MODELS.map(item => {
                const isOn = item.id === settings.model;
                return (
                  <label key={item.id} {...stylex.props(s.model, isOn && s.modelOn)}>
                    <input type="radio" name="model" checked={isOn} onChange={() => change('model', {model: item.id})} {...stylex.props(s.hidden)} />
                    <span {...stylex.props(s.radio, isOn && s.radioOn)}>{isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>
                    <span {...stylex.props(isOn && s.name)}>{item.name}</span>
                    <span {...stylex.props(s.small)}>{item.note}</span>
                  </label>
                );
              })}
            </fieldset>

            <div {...stylex.props(s.section)} {...marks('effort')}>
              <div {...stylex.props(s.legend)}>
                <span>
                  <span {...stylex.props(s.name)}>Effort</span> <span {...stylex.props(s.quiet)}>{EFFORTS[settings.effort].name}</span>
                </span>
                <span {...stylex.props(s.figure)}>{clock(now.seconds)}</span>
              </div>
              <EffortBars value={settings.effort} onChange={effort => change('effort', {effort})} />
            </div>

            <div {...stylex.props(s.section)} {...marks('temperature')}>
              <div {...stylex.props(s.legend)} style={{marginBottom: 0}}>
                <span {...stylex.props(s.name)}>Temperature</span>
                <span {...stylex.props(s.figure)}>{settings.temperature.toFixed(1)}</span>
              </div>
              <Slider label="Temperature" isLabelHidden min={0} max={2} step={0.1} value={settings.temperature} valueDisplay="none" onChange={(value: number) => change('temperature', {temperature: Math.round(value * 10) / 10})} />
              <div {...stylex.props(s.small, s.caption)}>Odds for the underlined words</div>
              <WordOdds temperature={settings.temperature} />
            </div>

            <div {...stylex.props(s.section)} {...marks('access')}>
              <div {...stylex.props(s.legend)}>
                <span {...stylex.props(s.name)}>Permissions</span>
              </div>
              <SegmentedControl label="Permissions" size="sm" layout="fill" value={settings.access} onChange={value => change('access', {access: value as Access})}>
                {ACCESS.map(item => (
                  <SegmentedControlItem key={item.id} value={item.id} label={item.name} />
                ))}
              </SegmentedControl>
              <p {...stylex.props(s.small, s.rule, settings.access === 'full' && s.ruleHot)} role="status">
                {access.rule}
              </p>
            </div>

            <div {...stylex.props(s.section)} style={{paddingBottom: 0}}>
              <div {...stylex.props(s.sandbox)}>
                {sandbox === 'ready' ? <span {...stylex.props(s.dot)} /> : <Spinner size="sm" aria-label="Working" />}
                <span {...stylex.props(s.grow)}>
                  <span {...stylex.props(s.name)}>Sandbox</span>{' '}
                  <span {...stylex.props(s.quiet)} role="status">
                    {sandbox === 'ready' ? sandboxNote : {restarting: 'Restarting', syncing: 'Syncing files', resetting: 'Resetting'}[sandbox]}
                  </span>
                </span>
                <MoreMenu
                  label="Sandbox actions"
                  size="sm"
                  isDisabled={sandbox !== 'ready'}
                  placement="above"
                  alignment="end"
                  items={[
                    {id: 'restart', label: 'Restart', description: 'Keeps your files', onClick: () => work('restarting', 'Restarted just now', 1600)},
                    {id: 'sync', label: 'Sync files', description: 'Copies changes from your computer', onClick: () => work('syncing', '12 files synced', 1400)},
                    {type: 'divider'},
                    {id: 'reset', label: 'Reset…', variant: 'destructive', onClick: () => setResetting(true)},
                  ]}
                />
              </div>
            </div>
          </div>

          <div {...stylex.props(s.foot)}>
            <span {...stylex.props(s.grow, s.small)} role="status">
              {isDefault ? 'New chats start this way' : gap === 0 ? 'As fast as your default' : \`\${clock(Math.abs(gap))} \${gap > 0 ? 'slower' : 'faster'} than default\`}
            </span>
            {!isDefault && (
              <span {...stylex.props(s.footTools)}>
                <Button
                  label="Undo"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSettings(saved);
                    setDecided({});
                  }}
                />
                <Button label="Make default" size="sm" variant="secondary" onClick={() => setSaved(settings)} />
              </span>
            )}
          </div>
        </section>
      )}

      <ResetDialog
        isOpen={isResetting}
        onClose={() => setResetting(false)}
        onReset={() => {
          setResetting(false);
          work('resetting', 'New, just now', 2000);
        }}
      />
    </div>
  );
}
`;export{e as default};