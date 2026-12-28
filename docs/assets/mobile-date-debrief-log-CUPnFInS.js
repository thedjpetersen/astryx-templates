var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Afterglow — Date Debrief Log. Every date becomes a star; every person, a constellation.
 *
 * Frame: 60px header · night-sky map (ease across, spark up) · debrief form ·
 *   save dock · three tabs (Tonight, People, Patterns).
 * Responsive contract: the sky is one viewBox that scales with the column; the
 *   form is a single column. From 480px up everything stays 430px wide.
 * Container policy: the sky is a dark picture in both schemes; the form sits on
 *   the bare stage, people use cards.
 * Fixture policy: twelve fixed entries. The sky, people and patterns are all
 *   derived from that one list, so saving a debrief changes every tab.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChevronRightIcon, MoonStarIcon, SparklesIcon, Trash2Icon, UsersIcon} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Slider} from '@astryxdesign/core/Slider';
import {TextArea} from '@astryxdesign/core/TextArea';

const THEME = {
  '--brand': 'light-dark(#9C2766, #FF9DC9)',
  '--ring': 'light-dark(#9C2766, #FF9DC9)',
  '--moon': 'light-dark(#F1B94A, #FFD27A)',
  '--moon-dark': 'light-dark(#D9D3E3, #3B3647)',
  '--serif': 'ui-serif, "New York", "Iowan Old Style", Georgia, serif',
  '--color-accent': 'light-dark(#9C2766, #FF9DC9)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3A0B25)',
  '--color-accent-muted': 'light-dark(rgba(156,39,102,0.12), rgba(255,157,201,0.18))',
  '--stage': 'color-mix(in srgb, #C0467F 4%, var(--color-background-body))',
  '--page': 'color-mix(in srgb, #C0467F 10%, var(--color-background-body))',
} as CSSProperties;

// ---------------------------------------------------------------------------
// PHONE STAGE — edge-to-edge on a phone, a hairlined 430px column on desktop.
// ---------------------------------------------------------------------------

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    backgroundColor: 'var(--page)',
    fontFamily: 'var(--font-family-body)',
    color: 'var(--color-text-primary)',
    WebkitFontSmoothing: 'antialiased',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  press: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: 0, ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--ring)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  toast: {
    position: 'absolute',
    insetInline: '12px',
    zIndex: 40,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '20px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.3,
    animationName: {
      default: stylex.keyframes({
        from: {opacity: 0, transform: 'translateY(14px) scale(0.97)'},
        to: {opacity: 1, transform: 'none'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '260ms',
    animationTimingFunction: 'var(--ease-standard)',
  },
  toastText: {flexGrow: 1, minWidth: 0, paddingBlock: '8px'},
  toastAction: {
    flexShrink: 0,
    minWidth: '44px',
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 700,
    textAlign: 'center',
    backgroundColor: {
      default: 'transparent',
      '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127,127,127,0.22)'},
    },
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
});

interface ToastState {
  id: number;
  text: string;
  undo?: () => void;
}

/** One toast at a time; a new one replaces the last, and each leaves on its own. */
function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (toast == null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({id: seq.current, text, undo});
  };
  return {toast, show, clear: () => setToast(null)};
}

function ToastDock({toast, bottom, onClear}: {toast: ToastState | null; bottom: number; onClear: () => void}) {
  return (
    <div role="status" aria-live="polite">
      {toast != null && (
        <div key={toast.id} {...stylex.props(shell.toast)} style={{bottom}}>
          <span {...stylex.props(shell.toastText)}>{toast.text}</span>
          {toast.undo != null && (
            <button
              type="button"
              {...stylex.props(shell.press, shell.toastAction)}
              onClick={() => {
                toast.undo?.();
                onClear();
              }}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TAB BAR
// ---------------------------------------------------------------------------

const tabStyles = stylex.create({
  bar: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    display: 'flex',
    paddingInline: '8px',
    paddingBottom: 'env(safe-area-inset-bottom)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  tab: {
    position: 'relative',
    flexGrow: 1,
    flexBasis: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    height: '60px',
    borderRadius: '14px',
    fontSize: '11px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--brand)'},
  badge: {
    position: 'absolute',
    top: '6px',
    insetInlineStart: 'calc(50% + 6px)',
    minWidth: '18px',
    height: '18px',
    paddingInline: '5px',
    borderRadius: '9px',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: '18px',
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--color-on-accent)',
    backgroundColor: 'var(--color-accent)',
    boxShadow: '0 0 0 2px var(--color-background-surface)',
  },
});

interface TabDef<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function TabBar<T extends string>({tabs, value, onChange}: {tabs: TabDef<T>[]; value: T; onChange: (id: T) => void}) {
  return (
    <nav aria-label="Sections" {...stylex.props(tabStyles.bar)}>
      {tabs.map(tab => {
        const isOn = tab.id === value;
        const badge = tab.badge ?? 0;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isOn ? 'page' : undefined}
            aria-label={badge > 0 ? \`\${tab.label}, \${badge} new\` : tab.label}
            {...stylex.props(shell.press, tabStyles.tab, isOn && tabStyles.tabOn)}
            onClick={() => onChange(tab.id)}>
            <Icon icon={tab.icon} size="md" />
            <span>{tab.label}</span>
            {badge > 0 && <span {...stylex.props(tabStyles.badge)}>{badge}</span>}
          </button>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

type Person = 'Alex' | 'Sam' | 'Riley' | 'Jordan' | 'Priya' | 'Marcus';
const PEOPLE: Person[] = ['Alex', 'Sam', 'Priya', 'Marcus', 'Riley', 'Jordan'];
const STAR: Record<Person, string> = {
  Alex: '#FFFFFF',
  Sam: '#FFD27A',
  Priya: '#FF9DC9',
  Marcus: '#8FE3D9',
  Riley: '#A9C1FF',
  Jordan: '#D3B8FF',
};

const VERDICTS = ['Never', 'Unsure', 'Friends', 'Again', 'Smitten'] as const;
type Verdict = 0 | 1 | 2 | 3 | 4;

const GOOD_SIGNS = ['Made me laugh', 'Asked questions', 'Planned it', 'On time', 'Easy silences'];
const WATCH_OUTS = ['Phone out', 'Talked over me', 'Ex talk', 'Vague plans'];

interface Entry {
  id: string;
  person: Person;
  spark: number;
  ease: number;
  verdict: Verdict;
  signs: string[];
  when: string;
  note: string;
}

const ENTRIES: Entry[] = [
  {id: 'e01', person: 'Alex', spark: 6, ease: 4, verdict: 3, signs: ['Made me laugh'], when: 'May 3', note: 'Talked until the bar closed.'},
  {id: 'e02', person: 'Sam', spark: 7, ease: 7, verdict: 3, signs: ['Asked questions'], when: 'May 9', note: 'Remembered my sister’s name.'},
  {id: 'e03', person: 'Sam', spark: 8, ease: 8, verdict: 3, signs: ['Easy silences'], when: 'May 16', note: 'A quiet walk, and none of it awkward.'},
  {id: 'e04', person: 'Sam', spark: 9, ease: 7, verdict: 4, signs: ['Planned it'], when: 'May 24', note: 'Booked the rooftop without being asked.'},
  {id: 'e05', person: 'Riley', spark: 4, ease: 6, verdict: 1, signs: [], when: 'May 30', note: 'Nice, but no pull.'},
  {id: 'e06', person: 'Riley', spark: 3, ease: 4, verdict: 2, signs: ['Phone out'], when: 'Jun 5', note: 'Checked scores twice mid-story.'},
  {id: 'e07', person: 'Jordan', spark: 2, ease: 8, verdict: 0, signs: ['Ex talk'], when: 'Jun 7', note: 'Forty minutes on the ex’s dog.'},
  {id: 'e08', person: 'Priya', spark: 9, ease: 10, verdict: 4, signs: ['Planned it', 'Made me laugh'], when: 'Jun 12', note: 'Gallery, then dumplings. Lost track of time.'},
  {id: 'e09', person: 'Priya', spark: 8, ease: 9, verdict: 4, signs: ['Planned it'], when: 'Jun 18', note: 'She had a backup plan for rain.'},
  {id: 'e10', person: 'Priya', spark: 10, ease: 9, verdict: 3, signs: ['On time'], when: 'Jun 21', note: 'Early, with iced coffee for me.'},
  {id: 'e11', person: 'Marcus', spark: 7, ease: 3, verdict: 3, signs: [], when: 'Jun 24', note: 'A solid first. We split the bill.'},
  {id: 'e12', person: 'Marcus', spark: 5, ease: 2, verdict: 2, signs: ['Vague plans'], when: 'Jun 28', note: '“Somewhere around eight-ish” again.'},
];

function suggest(spark: number, ease: number, signs: string[]): Verdict {
  const good = signs.filter(s => GOOD_SIGNS.includes(s)).length;
  const score = spark + ease + 2 * (good - (signs.length - good));
  if (score <= 8) return 0;
  if (score <= 12) return 1;
  if (score <= 15) return 2;
  return score <= 18 ? 3 : 4;
}

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
const SPARK_WORDS = ['None', 'Faint', 'Warm', 'Bright', 'Electric'];
const EASE_WORDS = ['Guarded', 'Stiff', 'Settling', 'Easy', 'Effortless'];
const wordFor = (words: string[], value: number) => words[Math.min(4, Math.floor((value - 1) / 2))];

// ---------------------------------------------------------------------------
// MOON — a verdict is a phase, from new to full.
// ---------------------------------------------------------------------------

function Moon({phase, size}: {phase: Verdict; size: number}) {
  const lit = phase / 4;
  const rx = Math.abs(1 - lit * 2) * 10;
  const sweep = lit > 0.5 ? 1 : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{display: 'block'}}>
      <circle cx="12" cy="12" r="10" fill="var(--moon-dark)" />
      {phase === 4 && <circle cx="12" cy="12" r="10" fill="var(--moon)" />}
      {phase > 0 && phase < 4 && (
        <path d={\`M12 2A10 10 0 0 1 12 22A\${rx} 10 0 0 \${sweep} 12 2Z\`} fill="var(--moon)" />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// SKY
// ---------------------------------------------------------------------------

const skyX = (ease: number) => 34 + ((ease - 1) / 9) * 304;
const skyY = (spark: number) => 196 - ((spark - 1) / 9) * 154;
/** Fixed pinpricks behind the real stars, spread evenly by a low-discrepancy step. */
const DUST = Array.from({length: 46}, (_, i) => ({
  x: ((i * 0.7548777) % 1) * 366,
  y: ((i * 0.5698403) % 1) * 196,
  r: i % 5 === 0 ? 1.1 : 0.6,
}));

const sky = stylex.create({
  frame: {
    position: 'relative',
    marginInline: '12px',
    borderRadius: '28px',
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(180deg, #140E33 0%, #33205C 48%, #7C3A6E 80%, #D06A6A 100%)',
    color: '#FFFFFF',
  },
  svg: {display: 'block', width: '100%', height: 'auto'},
  constellation: {
    transitionProperty: 'opacity',
    transitionDuration: '260ms',
  },
  draft: {
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'var(--ease-standard)',
  },
  glow: {
    transformBox: 'fill-box',
    transformOrigin: 'center',
    animationName: {
      default: stylex.keyframes({
        '0%, 100%': {transform: 'scale(0.85)', opacity: 0.28},
        '50%': {transform: 'scale(1.15)', opacity: 0.5},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: '2800ms',
    animationIterationCount: 'infinite',
  },
});

const SPARKLE = 'M0-9C1.2-2.6 2.6-1.2 9 0C2.6 1.2 1.2 2.6 0 9C-1.2 2.6-2.6 1.2-9 0C-2.6-1.2-1.2-2.6 0-9Z';

function Sky({
  entries,
  person,
  draft,
  onPick,
}: {
  entries: Entry[];
  person: Person;
  draft: {spark: number; ease: number};
  onPick: (person: Person) => void;
}) {
  const dx = skyX(draft.ease);
  const dy = skyY(draft.spark);
  const mine = entries.filter(e => e.person === person);
  const last = mine[mine.length - 1];
  return (
    <div {...stylex.props(sky.frame)}>
      <svg
        viewBox="0 0 366 240"
        role="img"
        aria-label={\`Map of \${entries.length} dates. Tonight with \${person} sits at spark \${draft.spark}, ease \${draft.ease}.\`}
        {...stylex.props(sky.svg)}>
        <g fill="#fff" opacity="0.6">
          {DUST.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} />
          ))}
        </g>
        <path d="M0 240v-20c40-14 74-4 112-12s66-18 118-10 88 2 136-8v52Z" fill="#1A1030" opacity="0.88" />
        <g fontSize="12" fontWeight="600" fill="#fff">
          <text x="18" y="230">Guarded</text>
          <text x="348" y="230" textAnchor="end">Effortless</text>
          <text x="18" y="28">More spark</text>
        </g>
        <path d="M22 186V40m-4 6 4-6 4 6" fill="none" stroke="#fff" opacity="0.5" strokeLinecap="round" strokeLinejoin="round" />

        {PEOPLE.map(name => {
          const stars = entries.filter(e => e.person === name);
          const isOn = name === person;
          const low = stars.reduce((a, b) => (b.spark < a.spark ? b : a), stars[0]);
          const line = stars.map((e, i) => \`\${i ? 'L' : 'M'}\${skyX(e.ease)} \${skyY(e.spark)}\`).join('');
          return (
            <g
              key={name}
              onClick={() => onPick(name)}
              opacity={isOn ? 1 : 0.78}
              {...stylex.props(sky.constellation)}
              style={{cursor: 'pointer'}}>
              <path d={line} fill="none" stroke={STAR[name]} strokeWidth="1.4" opacity="0.75" />
              {stars.map(e => (
                <g key={e.id} transform={\`translate(\${skyX(e.ease)} \${skyY(e.spark)})\`}>
                  <circle r="14" fill="transparent" />
                  {e.verdict === 4 ? (
                    <path d={SPARKLE} fill={STAR[name]} />
                  ) : (
                    <circle r={2.6 + e.verdict * 0.7} fill={STAR[name]} />
                  )}
                </g>
              ))}
              {stars.length > 0 && !isOn && (
                <text
                  x={skyX(low.ease)}
                  y={skyY(low.spark) + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={STAR[name]}>
                  {name}
                </text>
              )}
            </g>
          );
        })}

        {last != null && (
          <path
            d={\`M\${skyX(last.ease)} \${skyY(last.spark)}L\${dx} \${dy}\`}
            stroke={STAR[person]}
            strokeWidth="1.6"
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
        )}
        <g {...stylex.props(sky.draft)} style={{transform: \`translate(\${dx}px, \${dy}px)\`}}>
          <circle r="24" fill={STAR[person]} {...stylex.props(sky.glow)} />
          <path d={SPARKLE} fill={STAR[person]} transform="scale(1.55)" />
          <text y={draft.spark > 8 ? 32 : -24} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
            Tonight
          </text>
        </g>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// DEBRIEF FORM
// ---------------------------------------------------------------------------

const form = stylex.create({
  who: {
    display: 'flex',
    gap: '6px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    paddingInline: '16px',
    paddingBlock: '12px',
  },
  person: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  personOn: {
    backgroundColor: 'var(--color-background-card)',
    color: 'var(--color-text-primary)',
    boxShadow: 'inset 0 0 0 1px var(--color-border-emphasized)',
  },
  body: {paddingInline: '20px', paddingBottom: '24px', display: 'flex', flexDirection: 'column', gap: '10px'},
  title: {margin: 0, fontFamily: 'var(--serif)', fontSize: '26px', fontWeight: 600, lineHeight: 1.15, letterSpacing: '-0.015em'},
  axis: {display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'baseline', rowGap: '2px'},
  axisName: {fontSize: '16px', fontWeight: 600},
  axisWord: {fontSize: '15px', color: 'var(--color-text-secondary)'},
  axisSlider: {gridColumn: '1 / -1'},
  verdicts: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', marginInline: '-6px'},
  verdict: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    height: '80px',
    borderRadius: '20px',
    fontSize: '13px',
    fontWeight: 600,
  },
  verdictOn: {
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 2px var(--color-accent)',
  },
  hint: {margin: 0, fontSize: '14px', color: 'var(--color-text-secondary)'},
  group: {display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px'},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  chip: {
    height: '44px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontSize: '14px',
    fontWeight: 500,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  chipGood: {backgroundColor: 'var(--color-success-muted)', color: 'var(--color-text-success)', fontWeight: 600, boxShadow: 'none'},
  chipBad: {backgroundColor: 'var(--color-error-muted)', color: 'var(--color-text-error)', fontWeight: 600, boxShadow: 'none'},
  dock: {
    position: 'relative',
    zIndex: 20,
    flexShrink: 0,
    paddingBlock: '10px',
    paddingInline: '12px',
    backgroundColor: 'var(--color-background-surface)',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
});

interface Draft {
  person: Person;
  spark: number;
  ease: number;
  signs: string[];
  verdict: Verdict | null;
  note: string;
}

const FRESH: Draft = {person: 'Alex', spark: 7, ease: 6, signs: ['Made me laugh'], verdict: null, note: ''};

function Axis({
  name,
  words,
  value,
  onChange,
}: {
  name: string;
  words: string[];
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div {...stylex.props(form.axis)}>
      <span {...stylex.props(form.axisName)}>{name}</span>
      <span {...stylex.props(form.axisWord)}>{wordFor(words, value)}</span>
      <div {...stylex.props(form.axisSlider)}>
        <Slider
          label={name}
          isLabelHidden
          min={1}
          max={10}
          value={value}
          valueDisplay="none"
          formatValue={v => \`\${v} of 10, \${wordFor(words, v)}\`}
          onChange={onChange}
          containerStyle={{paddingBlock: 8}}
        />
      </div>
    </div>
  );
}

function Tonight({entries, draft, setDraft}: {entries: Entry[]; draft: Draft; setDraft: (draft: Draft) => void}) {
  const count = entries.filter(e => e.person === draft.person).length;
  const hint = suggest(draft.spark, draft.ease, draft.signs);
  const shown = draft.verdict ?? hint;
  const toggle = (sign: string) =>
    setDraft({
      ...draft,
      signs: draft.signs.includes(sign) ? draft.signs.filter(s => s !== sign) : [...draft.signs, sign],
    });
  return (
    <>
      <Sky entries={entries} person={draft.person} draft={draft} onPick={person => setDraft({...draft, person})} />
      <div role="group" aria-label="Who did you see?" {...stylex.props(form.who)}>
        {PEOPLE.map(name => {
          const isOn = name === draft.person;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={isOn}
              {...stylex.props(shell.press, form.person, isOn && form.personOn)}
              onClick={() => setDraft({...draft, person: name})}>
              {name}
            </button>
          );
        })}
      </div>
      <div {...stylex.props(form.body)}>
        <h2 {...stylex.props(form.title)}>
          {ORDINAL[count] ?? 'Another'} date with {draft.person}
        </h2>
        <Axis name="Spark" words={SPARK_WORDS} value={draft.spark} onChange={spark => setDraft({...draft, spark})} />
        <Axis name="Ease" words={EASE_WORDS} value={draft.ease} onChange={ease => setDraft({...draft, ease})} />
        <div {...stylex.props(form.group)}>
          <div role="radiogroup" aria-label="Would you see them again?" {...stylex.props(form.verdicts)}>
            {VERDICTS.map((label, i) => {
              const isOn = i === shown;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  {...stylex.props(shell.press, form.verdict, isOn && form.verdictOn)}
                  onClick={() => setDraft({...draft, verdict: i as Verdict})}>
                  <Moon phase={i as Verdict} size={32} />
                  {label}
                </button>
              );
            })}
          </div>
          <p {...stylex.props(form.hint)}>
            {draft.verdict == null || draft.verdict === hint
              ? 'Picked from your answers. Change it if it feels off.'
              : \`Your answers lean towards \${VERDICTS[hint].toLowerCase()}. Your call wins.\`}
          </p>
        </div>
        <div {...stylex.props(form.group)}>
          <Heading level={3}>What stood out</Heading>
          <div {...stylex.props(form.chips)}>
            {[...GOOD_SIGNS, ...WATCH_OUTS].map(sign => {
              const isOn = draft.signs.includes(sign);
              const isGood = GOOD_SIGNS.includes(sign);
              return (
                <button
                  key={sign}
                  type="button"
                  aria-pressed={isOn}
                  {...stylex.props(shell.press, form.chip, isOn && isGood && form.chipGood, isOn && !isGood && form.chipBad)}
                  onClick={() => toggle(sign)}>
                  {sign}
                </button>
              );
            })}
          </div>
        </div>
        <TextArea
          label="The moment worth keeping"
          placeholder="Something they said, a look, the song that was on"
          rows={3}
          value={draft.note}
          onChange={note => setDraft({...draft, note})}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// PEOPLE
// ---------------------------------------------------------------------------

const people = stylex.create({
  list: {display: 'flex', flexDirection: 'column', gap: '12px', paddingInline: '12px', paddingBottom: '24px'},
  card: {
    display: 'grid',
    gridTemplateColumns: '88px 1fr 20px',
    alignItems: 'center',
    gap: '14px',
    width: '100%',
    padding: '10px',
    paddingInlineEnd: '16px',
    borderRadius: '24px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  mini: {
    display: 'block',
    width: '88px',
    height: '88px',
    borderRadius: '18px',
    backgroundImage: 'linear-gradient(180deg, #140E33 0%, #33205C 60%, #7C3A6E 100%)',
  },
  name: {fontFamily: 'var(--serif)', fontSize: '21px', fontWeight: 600, lineHeight: 1.2},
  note: {
    marginTop: '2px',
    fontSize: '14px',
    lineHeight: 1.35,
    color: 'var(--color-text-secondary)',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  moons: {display: 'flex', gap: '6px', marginTop: '8px'},
  entry: {
    display: 'grid',
    gridTemplateColumns: '32px 1fr 44px',
    gap: '14px',
    alignItems: 'start',
    paddingBlock: '14px',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  when: {fontSize: '14px', color: 'var(--color-text-secondary)'},
  words: {fontSize: '16px', lineHeight: 1.4},
});

function MiniSky({entries, person}: {entries: Entry[]; person: Person}) {
  const x = (e: number) => 10 + ((e - 1) / 9) * 68;
  const y = (s: number) => 78 - ((s - 1) / 9) * 68;
  return (
    <svg viewBox="0 0 88 88" aria-hidden {...stylex.props(people.mini)}>
      <path
        d={entries.map((e, i) => \`\${i ? 'L' : 'M'}\${x(e.ease)} \${y(e.spark)}\`).join('')}
        fill="none"
        stroke={STAR[person]}
        strokeWidth="1.5"
        opacity="0.8"
      />
      {entries.map(e => (
        <circle key={e.id} cx={x(e.ease)} cy={y(e.spark)} r={e.verdict === 4 ? 5 : 3.4} fill={STAR[person]} />
      ))}
    </svg>
  );
}

function PeopleTab({entries, onOpen}: {entries: Entry[]; onOpen: (person: Person) => void}) {
  const met = PEOPLE.filter(name => entries.some(e => e.person === name));
  return (
    <div {...stylex.props(people.list)}>
      {met.map(name => {
        const dates = entries.filter(e => e.person === name);
        const last = dates[dates.length - 1];
        return (
          <button key={name} type="button" {...stylex.props(shell.press, people.card)} onClick={() => onOpen(name)}>
            <MiniSky entries={dates} person={name} />
            <span>
              <div {...stylex.props(people.name)}>{name}</div>
              <div {...stylex.props(people.note)}>{last.note || \`\${last.when}, \${VERDICTS[last.verdict].toLowerCase()}\`}</div>
              <div aria-label={dates.map(d => VERDICTS[d.verdict]).join(', ')} role="img" {...stylex.props(people.moons)}>
                {dates.map(d => (
                  <Moon key={d.id} phase={d.verdict} size={20} />
                ))}
              </div>
            </span>
            <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
          </button>
        );
      })}
    </div>
  );
}

function PersonSheet({
  person,
  entries,
  onClose,
  onRemove,
}: {
  person: Person | null;
  entries: Entry[];
  onClose: () => void;
  onRemove: (entry: Entry) => void;
}) {
  const [shown, setShown] = useState<Person>('Alex');
  if (person != null && person !== shown) setShown(person);
  const dates = entries.filter(e => e.person === shown);
  return (
    <BottomSheet
      label={\`Dates with \${shown}\`}
      isOpen={person != null}
      onOpenChange={open => !open && onClose()}
      height="hug"
      style={{maxWidth: 430}}>
      <h2 {...stylex.props(form.title)} style={{paddingBlock: '8px 14px'}}>
        {dates.length === 1 ? 'One date' : \`\${dates.length} dates\`} with {shown}
      </h2>
      {dates.map(e => (
        <div key={e.id} {...stylex.props(people.entry)}>
          <Moon phase={e.verdict} size={32} />
          <div>
            <div {...stylex.props(people.when)}>
              {e.when}, {VERDICTS[e.verdict].toLowerCase()}
            </div>
            <div {...stylex.props(people.words)}>{e.note || 'No note'}</div>
          </div>
          <IconButton
            label={\`Remove \${e.when}\`}
            variant="ghost"
            icon={<Icon icon={Trash2Icon} size="sm" />}
            style={{width: 44, height: 44}}
            onClick={() => onRemove(e)}
          />
        </div>
      ))}
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// PATTERNS
// ---------------------------------------------------------------------------

const pattern = stylex.create({
  body: {display: 'flex', flexDirection: 'column', gap: '28px', paddingInline: '20px', paddingBottom: '28px'},
  phases: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', alignItems: 'end', height: '190px'},
  phase: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px'},
  phaseLabel: {marginTop: '4px', fontSize: '13px', fontWeight: 600},
  item: {display: 'grid', gridTemplateColumns: '48px 1fr', gap: '12px', alignItems: 'center'},
  figure: {fontFamily: 'var(--serif)', fontSize: '44px', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em', color: 'var(--brand)'},
  claim: {margin: 0, fontSize: '17px', lineHeight: 1.35, textWrap: 'pretty'},
  best: {
    display: 'grid',
    gridTemplateColumns: '88px 1fr',
    alignItems: 'center',
    gap: '14px',
    marginInline: '-8px',
    padding: '10px',
    borderRadius: '24px',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'inset 0 0 0 1px var(--color-border)',
  },
  sub: {marginTop: '4px', fontSize: '14px', color: 'var(--color-text-secondary)'},
});

function PatternsTab({entries}: {entries: Entry[]}) {
  const easy = entries.filter(e => e.ease >= 7).length;
  const smitten = entries.filter(e => e.verdict === 4);
  const planned = smitten.filter(e => e.signs.includes('Planned it')).length;
  const met = PEOPLE.map(name => entries.filter(e => e.person === name)).filter(d => d.length > 0);
  const again = met.filter(d => d.length > 1).length;
  const facts = [
    {n: \`\${easy}\`, claim: \`of \${entries.length} dates felt easy\`, sub: 'You rated ease 7 or higher'},
    {n: \`\${planned}\`, claim: \`of \${smitten.length} smitten nights were planned for you\`, sub: 'Plans matter more than you say they do'},
    {n: \`\${again}\`, claim: \`of \${met.length} people got a second date\`, sub: 'You give most people another chance'},
  ];
  const best = entries.reduce((a, b) => (b.spark + b.ease > a.spark + a.ease ? b : a), entries[0]);
  return (
    <div {...stylex.props(pattern.body)}>
      <div role="img" aria-label={VERDICTS.map((v, i) => \`\${v} \${entries.filter(e => e.verdict === i).length}\`).join(', ')} {...stylex.props(pattern.phases)}>
        {VERDICTS.map((label, i) => (
          <div key={label} {...stylex.props(pattern.phase)}>
            {entries
              .filter(e => e.verdict === i)
              .slice(0, 6)
              .map(e => (
                <Moon key={e.id} phase={i as Verdict} size={22} />
              ))}
            <span {...stylex.props(pattern.phaseLabel)}>{label}</span>
          </div>
        ))}
      </div>
      {facts.map(f => (
        <div key={f.claim} {...stylex.props(pattern.item)}>
          <span {...stylex.props(pattern.figure)}>{f.n}</span>
          <div>
            <p {...stylex.props(pattern.claim)}>{f.claim}</p>
            <div {...stylex.props(pattern.sub)}>{f.sub}</div>
          </div>
        </div>
      ))}
      <section {...stylex.props(pattern.best)}>
        <MiniSky entries={[best]} person={best.person} />
        <div>
          <div {...stylex.props(pattern.sub)}>Your brightest night, {best.when}</div>
          <div {...stylex.props(people.name)}>{best.person}</div>
          <div {...stylex.props(people.note)}>{best.note}</div>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SCREEN
// ---------------------------------------------------------------------------

type TabId = 'tonight' | 'people' | 'patterns';
const TITLES: Record<TabId, string> = {tonight: 'Afterglow', people: 'People', patterns: 'Patterns'};
const TAB_ICON: Record<TabId, LucideIcon> = {tonight: MoonStarIcon, people: UsersIcon, patterns: SparklesIcon};

const screen = stylex.create({
  header: {display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, height: '60px', paddingInline: '20px'},
  title: {margin: 0, flexGrow: 1, fontFamily: 'var(--serif)', fontSize: '25px', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.015em'},
  date: {fontSize: '14px', color: 'var(--color-text-secondary)'},
});

function AfterglowMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <path d="M17 3a12 12 0 1 0 9.5 16.500A10 10 0 0 1 17 3Z" fill="var(--brand)" />
      <circle cx="21" cy="9" r="2.2" fill="var(--moon)" />
      <circle cx="26" cy="13" r="1.5" fill="var(--moon)" />
    </svg>
  );
}

export default function MobileDateDebriefLogTemplate() {
  const [tab, setTab] = useState<TabId>('tonight');
  const [entries, setEntries] = useState(ENTRIES);
  const [draft, setDraft] = useState<Draft>(FRESH);
  const [openPerson, setOpenPerson] = useState<Person | null>(null);
  const seq = useRef(13);
  const {toast, show, clear} = useToast();

  const save = () => {
    const before = entries;
    const entry: Entry = {
      id: \`e\${seq.current}\`,
      person: draft.person,
      spark: draft.spark,
      ease: draft.ease,
      verdict: draft.verdict ?? suggest(draft.spark, draft.ease, draft.signs),
      signs: draft.signs,
      when: 'Tonight',
      note: draft.note.trim(),
    };
    seq.current += 1;
    setEntries([...before, entry]);
    setDraft({...FRESH, person: draft.person, signs: []});
    setTab('people');
    show(\`Saved your night with \${draft.person}\`, () => {
      setEntries(before);
      setDraft(draft);
      setTab('tonight');
    });
  };

  const remove = (entry: Entry) => {
    const before = entries;
    setEntries(before.filter(e => e.id !== entry.id));
    setOpenPerson(null);
    show(\`Removed \${entry.when} with \${entry.person}\`, () => setEntries(before));
  };

  return (
    <div {...stylex.props(shell.page)} style={THEME}>
      <main {...stylex.props(shell.stage)}>
        <header {...stylex.props(screen.header)}>
          <AfterglowMark />
          <h1 {...stylex.props(screen.title)}>{TITLES[tab]}</h1>
          <span {...stylex.props(screen.date)}>{entries.length} dates</span>
        </header>
        <div key={tab} {...stylex.props(shell.scroll)}>
          {tab === 'tonight' && <Tonight entries={entries} draft={draft} setDraft={setDraft} />}
          {tab === 'people' && <PeopleTab entries={entries} onOpen={setOpenPerson} />}
          {tab === 'patterns' && <PatternsTab entries={entries} />}
        </div>
        <ToastDock toast={toast} bottom={74} onClear={clear} />
        {tab === 'tonight' && (
          <div {...stylex.props(form.dock)}>
            <Button
              label={\`Save tonight with \${draft.person}\`}
              variant="primary"
              width="100%"
              style={{height: 52, fontSize: 17}}
              onClick={save}
            />
          </div>
        )}
        <TabBar<TabId>
          value={tab}
          onChange={setTab}
          tabs={(['tonight', 'people', 'patterns'] as TabId[]).map(id => ({
            id,
            label: id === 'tonight' ? 'Tonight' : TITLES[id],
            icon: TAB_ICON[id],
          }))}
        />
        <PersonSheet person={openPerson} entries={entries} onClose={() => setOpenPerson(null)} onRemove={remove} />
      </main>
    </div>
  );
}
`;export{e as default};