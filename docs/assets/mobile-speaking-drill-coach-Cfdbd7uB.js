var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sayso: practice a phrase by keeping every syllable on the road.
 *
 * Frame: header, a colored stage with the phrase standing on its melody, coaching
 *   for the chosen syllable, earlier tries, and a dock with Listen, mic and Slow.
 * Responsive contract: syllables are placed as shares of the stage width, so the
 *   phrase fits any phone. From 480px up the column stays 430px wide and centered.
 * Container policy: the stage is a solid yellow object; the rest is flat rows.
 * Fixture policy: tries are scripted. A try's score is the average of its syllable
 *   scores, and a syllable's distance from the road is its missing points.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ArrowRightIcon, CheckIcon, MicIcon, SnailIcon, Volume2Icon} from 'lucide-react';

import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';

const THEME = {
  '--color-accent': 'light-dark(#1D1A0C, #FFD23C)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1D1A0C)',
  '--stage': 'light-dark(#FFCF33, #2B260F)',
  '--ink': 'light-dark(#1D1A0C, #FFDF75)',
  '--ink-soft': 'light-dark(#5A4A0C, #CDB767)',
  '--road': 'light-dark(#FFE68F, #4C421A)',
  '--road-line': 'light-dark(#E0AC0B, #7D6C28)',
  '--miss': 'light-dark(#C0231B, #FF8A7A)',
  '--miss-ink': 'light-dark(#FFFFFF, #3B0B06)',
  '--bar': 'light-dark(#1D1A0C, #FFD23C)',
  '--bar-miss': 'light-dark(#D8392F, #FF8A7A)',
} as CSSProperties;

const focus = {
  outlineWidth: {default: 0, ':focus-visible': '2px'},
  outlineStyle: 'solid',
  outlineColor: 'var(--color-accent)',
  outlineOffset: '2px',
} as const;

// ---------------------------------------------------------------------------
// FIXTURES
// ---------------------------------------------------------------------------

interface Syllable {
  text: string;
  /** Share of the phrase's length. */
  weight: number;
  /** Native pitch, 0 low to 1 high. */
  pitch: number;
  /** Ends a written word, so a little air follows. */
  endsWord?: boolean;
  miss: string;
  hit: string;
}
interface Phrase {
  id: string;
  meaning: string;
  syllables: Syllable[];
  tries: number[][];
  shown: number;
}

const PHRASES: Phrase[] = [
  {
    id: 'cafe',
    meaning: 'I would like a coffee',
    shown: 4,
    syllables: [
      {text: 'Me', weight: 40, pitch: 0.22, endsWord: true, miss: 'Shorter. It should barely touch the ground.', hit: 'Short and light, just right.'},
      {text: 'gus', weight: 44, pitch: 0.36, miss: 'Round your lips more on the u.', hit: 'Good round u.'},
      {text: 'ta', weight: 29, pitch: 0.5, miss: 'You rushed this one. Give it a full beat.', hit: 'Nice and even.'},
      {text: 'rí', weight: 30, pitch: 0.92, miss: 'You said it flat. This is the top of the hill: tap the r once and lift.', hit: 'That is the lift. Tapped r, high note.'},
      {text: 'a', weight: 26, pitch: 0.62, endsWord: true, miss: 'Let it slide down from the í.', hit: 'Smooth slide down.'},
      {text: 'un', weight: 38, pitch: 0.4, endsWord: true, miss: 'Join it to the word before, with no gap.', hit: 'Joined up nicely.'},
      {text: 'ca', weight: 33, pitch: 0.46, miss: 'Too much air on the c. Keep it dry.', hit: 'Clean, dry c.'},
      {text: 'fé', weight: 32, pitch: 0.8, miss: 'You dropped off at the end. Finish high.', hit: 'Strong finish.'},
    ],
    tries: [
      [72, 66, 50, 38, 74, 64, 54, 46],
      [80, 74, 60, 45, 80, 72, 62, 55],
      [85, 80, 66, 50, 84, 78, 65, 60],
      [90, 84, 78, 54, 88, 80, 74, 60],
      [92, 88, 79, 63, 90, 85, 79, 88],
      [95, 92, 86, 84, 93, 90, 86, 94],
    ],
  },
  {
    id: 'cuenta',
    meaning: 'The bill, please',
    shown: 1,
    syllables: [
      {text: 'La', weight: 34, pitch: 0.3, endsWord: true, miss: 'Shorter. Lean straight into the next word.', hit: 'Quick and light.'},
      {text: 'cuen', weight: 62, pitch: 0.88, miss: 'Start higher, and glide from u to e.', hit: 'Lovely glide.'},
      {text: 'ta', weight: 30, pitch: 0.42, endsWord: true, miss: 'Let your voice fall here.', hit: 'Good fall.'},
      {text: 'por', weight: 42, pitch: 0.34, endsWord: true, miss: 'One light r, not a growl.', hit: 'Light r. Good.'},
      {text: 'fa', weight: 30, pitch: 0.48, miss: 'Open your mouth wider on the a.', hit: 'Open and clear.'},
      {text: 'vor', weight: 42, pitch: 0.78, miss: 'The v is soft, almost a b.', hit: 'Soft v, strong finish.'},
    ],
    tries: [
      [82, 55, 70, 62, 78, 58],
      [90, 78, 84, 80, 88, 74],
      [94, 90, 91, 88, 92, 87],
    ],
  },
];

const PASS = 70;
const average = (scores: number[]) => Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);

// ---------------------------------------------------------------------------
// ROAD GEOMETRY — in a 390 by 268 stage.
// ---------------------------------------------------------------------------

const W = 390;
const H = 268;
const HALF = 25;
const roadY = (pitch: number) => 216 - pitch * 164;

function centers(phrase: Phrase): number[] {
  const gap = 12;
  const gaps = phrase.syllables.slice(0, -1).filter(s => s.endsWord).length * gap;
  const total = phrase.syllables.reduce((sum, s) => sum + s.weight, 0);
  const scale = (W - 44 - gaps) / total;
  let x = 22;
  return phrase.syllables.map(s => {
    const width = s.weight * scale;
    const at = x + width / 2;
    x += width + (s.endsWord ? gap : 0);
    return at;
  });
}
/** Smooth road through every syllable: flat tangents, so hills crest on a syllable. */
function roadPath(phrase: Phrase, xs: number[]): string {
  const ys = phrase.syllables.map(s => roadY(s.pitch));
  const last = xs.length - 1;
  let over = \`M-10 \${ys[0] - HALF}H\${xs[0]}\`;
  let under = \`H\${xs[last]}\`;
  for (let i = 1; i <= last; i += 1) {
    const mid = (xs[i - 1] + xs[i]) / 2;
    over += \`C\${mid} \${ys[i - 1] - HALF} \${mid} \${ys[i] - HALF} \${xs[i]} \${ys[i] - HALF}\`;
  }
  for (let i = last; i > 0; i -= 1) {
    const mid = (xs[i - 1] + xs[i]) / 2;
    under += \`C\${mid} \${ys[i] + HALF} \${mid} \${ys[i - 1] + HALF} \${xs[i - 1]} \${ys[i - 1] + HALF}\`;
  }
  return \`\${over}H\${W + 10}V\${ys[last] + HALF}\${under}H-10Z\`;
}
/** A miss falls off the road by its missing points; fine syllables stay on it. */
function drop(score: number, pitch: number): number {
  if (score >= PASS) return 0;
  const away = 56 + (PASS - score) * 1.1;
  return pitch < 0.45 ? -away : away;
}

const roll = stylex.keyframes({from: {opacity: 0, transform: 'translateY(6px)'}, to: {opacity: 1, transform: 'none'}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', WebkitFontSmoothing: 'antialiased'},
  phone: {position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)'}},
  scroll: {flexGrow: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none'},
  header: {display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0, minHeight: '60px', paddingInlineStart: '20px', paddingInlineEnd: '12px'},
  block: {display: 'block', flexShrink: 0},
  title: {margin: 0, fontSize: '17px', lineHeight: '23px', fontWeight: 600},
  press: {appearance: 'none', margin: 0, padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'start', cursor: 'pointer', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', ...focus},
  stage: {position: 'relative', flexShrink: 0, backgroundColor: 'var(--stage)', color: 'var(--ink)', overflow: 'hidden'},
  place: {fontSize: '15px', fontWeight: 600, paddingInlineEnd: '8px'},
  brand: {display: 'flex', alignItems: 'center', gap: '10px', flexGrow: 1},
  meaning: {display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', paddingInline: '20px', paddingTop: '4px'},
  meaningText: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 550, color: 'var(--ink-soft)'},
  score: {fontSize: '56px', lineHeight: '52px', fontWeight: 750, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  road: {position: 'relative', width: '100%', aspectRatio: '390 / 268'},
  roadArt: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  syllable: {position: 'absolute', display: 'grid', placeItems: 'center', width: '44px', height: '52px', marginInlineStart: '-22px', marginTop: '-26px', borderRadius: '14px', fontSize: '27px', fontWeight: 750, letterSpacing: '-0.03em', textAlign: 'center', color: 'var(--ink)', outlineColor: 'var(--ink)', transitionProperty: 'top, transform, color', transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'}, transitionTimingFunction: 'cubic-bezier(0.3, 1.4, 0.5, 1)'},
  missed: {color: 'var(--miss)'},
  chosen: {textDecorationLine: 'underline', textDecorationThickness: '4px', textUnderlineOffset: '4px'},
  passed: {transform: 'translateY(-6px) scale(1.14)'},
  coach: {display: 'flex', alignItems: 'center', gap: '16px', minHeight: '92px', paddingInline: '20px', paddingBlock: '12px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
  badge: {display: 'grid', placeItems: 'center', flexShrink: 0, width: '62px', height: '62px', borderRadius: '20px', fontSize: '24px', fontWeight: 750, fontVariantNumeric: 'tabular-nums', backgroundColor: 'var(--bar)', color: 'var(--color-on-accent)'},
  badgeMiss: {backgroundColor: 'var(--miss)', color: 'var(--miss-ink)'},
  tip: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 500, textWrap: 'pretty', animationName: {default: roll, '@media (prefers-reduced-motion: reduce)': 'none'}, animationDuration: '220ms'},
  section: {paddingInline: '20px', paddingTop: '16px', paddingBottom: '12px'},
  attempt: {display: 'grid', gridTemplateColumns: '60px 1fr 44px', alignItems: 'center', gap: '14px', width: '100%', minHeight: '60px', fontSize: '16px', fontWeight: 550, borderTopWidth: {default: '1px', ':first-of-type': 0}, borderTopStyle: 'solid', borderTopColor: 'var(--color-border)', color: 'var(--color-text-secondary)'},
  attemptOn: {color: 'var(--color-text-primary)', fontWeight: 700},
  bars: {display: 'flex', alignItems: 'flex-end', gap: '5px', height: '36px'},
  bar: {flexGrow: 1, borderRadius: '4px', backgroundColor: 'var(--bar)'},
  barMiss: {backgroundColor: 'var(--bar-miss)'},
  dim: {opacity: 0.32},
  attemptScore: {textAlign: 'end', fontSize: '19px', fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  dock: {position: 'relative', flexShrink: 0, display: 'grid', gridTemplateColumns: '1fr 88px 1fr', alignItems: 'center', gap: '12px', paddingInline: '16px', paddingTop: '10px', paddingBottom: 'max(14px, env(safe-area-inset-bottom))', backgroundColor: 'var(--color-background-surface)', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  side: {display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', height: '56px', borderRadius: '28px', fontSize: '16px', fontWeight: 600, backgroundColor: 'var(--color-background-muted)', opacity: {default: 1, ':disabled': 0.4}},
  sideOn: {backgroundColor: 'var(--stage)', color: 'var(--ink)'},
  mic: {position: 'relative', display: 'grid', placeItems: 'center', width: '88px', height: '88px', borderRadius: '44px', backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', transitionProperty: 'transform', transitionDuration: '160ms', transform: {default: 'none', ':active': 'scale(0.95)'}},
  micRing: {position: 'absolute', inset: '-6px', width: '100px', height: '100px', transform: 'rotate(-90deg)', pointerEvents: 'none'},
  wave: {display: 'flex', alignItems: 'center', gap: '4px'},
  waveBar: {width: '5px', borderRadius: '3px', backgroundColor: 'currentColor'},
  passBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingInline: '20px', paddingBlock: '12px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'var(--color-border)'},
});

function SaysoMark() {
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden {...stylex.props(styles.block)}>
      <path d="M8 0h18a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H15l-8 6v-6.200A8 8 0 0 1 0 16V8a8 8 0 0 1 8-8Z" fill="var(--ink)" />
      <path d="M6 15q5.500 0 8-4t6 0 8-5" fill="none" stroke="var(--stage)" strokeWidth="3.400" strokeLinecap="round" />
    </svg>
  );
}

/** Drives 0 to 1 over a duration while a mode is running. */
function useRun(duration: number, onEnd: (mode: 'mic' | 'listen') => void) {
  const [mode, setMode] = useState<'mic' | 'listen' | null>(null);
  const [progress, setProgress] = useState(0);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (mode === null) return undefined;
    let frame = 0;
    let begun: number | null = null;
    const tick = (now: number) => {
      begun ??= now;
      const p = Math.min(1, (now - begun) / duration);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(tick);
      else {
        setMode(null);
        setProgress(0);
        end.current(mode);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, duration]);
  return {mode, progress, start: setMode};
}

export default function MobileSpeakingDrillCoachTemplate() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const phrase = PHRASES[phraseIndex];
  const [counts, setCounts] = useState(PHRASES.map(p => p.shown));
  const [picked, setPicked] = useState<number | null>(null);
  const [syllable, setSyllable] = useState(3);
  const [isSlow, setSlow] = useState(false);
  const count = counts[phraseIndex];
  const shown = picked ?? count - 1;
  const scores = phrase.tries[shown];
  const total = average(scores);
  const xs = centers(phrase);
  const path = roadPath(phrase, xs);

  const {mode, progress, start} = useRun(isSlow ? 4600 : 2600, finished => {
    if (finished !== 'mic') return;
    const next = Math.min(count, phrase.tries.length - 1);
    setCounts(counts.map((c, i) => (i === phraseIndex ? Math.min(phrase.tries.length, c + 1) : c)));
    setPicked(null);
    const fresh = phrase.tries[next];
    setSyllable(fresh.indexOf(Math.min(...fresh)));
  });
  const markerX = progress * W;
  const nearest = mode === null ? -1 : xs.findIndex((x, i) => markerX < (i === xs.length - 1 ? W : (x + xs[i + 1]) / 2));
  const markerY = (() => {
    const i = xs.findIndex(x => markerX < x);
    if (i <= 0) return roadY(phrase.syllables[i === 0 ? 0 : phrase.syllables.length - 1].pitch);
    const t = (markerX - xs[i - 1]) / (xs[i] - xs[i - 1]);
    const ease = t * t * (3 - 2 * t);
    return roadY(phrase.syllables[i - 1].pitch) * (1 - ease) + roadY(phrase.syllables[i].pitch) * ease;
  })();
  const chosen = phrase.syllables[syllable];
  const isMissed = scores[syllable] < PASS;
  const hasPassed = average(phrase.tries[count - 1]) >= 85;

  return (
    <div {...stylex.props(styles.page)} style={THEME}>
      <main {...stylex.props(styles.phone)}>
        <section aria-label="Phrase" {...stylex.props(styles.stage)}>
          <header {...stylex.props(styles.header)}>
            <span {...stylex.props(styles.brand)}>
              <SaysoMark />
              <Heading level={1} style={{color: 'var(--ink)'}}>
                Sayso
              </Heading>
            </span>
            <span {...stylex.props(styles.place)}>At the café, {phraseIndex + 8} of 12</span>
          </header>
          <div {...stylex.props(styles.meaning)}>
            <p {...stylex.props(styles.meaningText)}>{phrase.meaning}</p>
            <span role="status" aria-label={\`Score \${total}\`} {...stylex.props(styles.score)}>
              {total}
            </span>
          </div>
          <div {...stylex.props(styles.road)}>
            <svg viewBox={\`0 0 \${W} \${H}\`} aria-hidden {...stylex.props(styles.roadArt)}>
              <path d={path} fill="var(--road)" stroke="var(--road-line)" strokeWidth="4" strokeLinejoin="round" />
              {mode === null
                ? phrase.syllables.map((s, i) => {
                    const fall = drop(scores[i], s.pitch);
                    if (fall === 0) return null;
                    const way = Math.sign(fall);
                    const from = roadY(s.pitch) + fall - way * 19;
                    const to = roadY(s.pitch) + way * (HALF - 12);
                    return (
                      <path
                        key={i}
                        d={\`M\${xs[i]} \${from}V\${to}M\${xs[i] - 5} \${to + way * 6}L\${xs[i]} \${to}L\${xs[i] + 5} \${to + way * 6}\`}
                        fill="none"
                        stroke="var(--miss)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  })
                : null}
              {mode !== null ? <circle cx={markerX} cy={markerY} r="25" fill="var(--stage)" stroke="var(--ink)" strokeWidth="4" /> : null}
            </svg>
            {phrase.syllables.map((s, i) => {
              const isOff = mode !== 'listen' && scores[i] < PASS;
              const y = roadY(s.pitch) + (mode === 'listen' ? 0 : drop(scores[i], s.pitch));
              return (
                <button
                  key={s.text + String(i)}
                  type="button"
                  aria-pressed={i === syllable}
                  aria-label={\`\${s.text}, \${scores[i]}\`}
                  {...stylex.props(styles.press, styles.syllable, isOff && styles.missed, i === syllable && mode === null && styles.chosen, i === nearest && styles.passed)}
                  style={{left: \`\${(xs[i] / W) * 100}%\`, top: \`\${(y / H) * 100}%\`}}
                  onClick={() => setSyllable(i)}>
                  {s.text}
                </button>
              );
            })}
          </div>
        </section>

        <div {...stylex.props(styles.scroll)}>
          {hasPassed && phraseIndex < PHRASES.length - 1 ? (
            <div {...stylex.props(styles.passBar)}>
              <span {...stylex.props(styles.title)}>You’ve got this one</span>
              <Button
                label="Next phrase"
                variant="primary"
                endContent={<Icon icon={ArrowRightIcon} size="sm" color="inherit" />}
                style={{height: 44, paddingInline: 18}}
                onClick={() => {
                  setPhraseIndex(phraseIndex + 1);
                  setPicked(null);
                  setSyllable(1);
                }}
              />
            </div>
          ) : null}
          <div {...stylex.props(styles.coach)}>
            <span {...stylex.props(styles.badge, isMissed && styles.badgeMiss)}>{scores[syllable]}</span>
            <p key={\`\${syllable}-\${shown}\`} aria-live="polite" {...stylex.props(styles.tip)}>
              {isMissed ? chosen.miss : chosen.hit}
            </p>
          </div>
          <section aria-label="Your tries" {...stylex.props(styles.section)}>
            {phrase.tries
              .slice(0, count)
              .map((t, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === shown}
                  aria-label={\`Try \${i + 1}, score \${average(t)}\`}
                  {...stylex.props(styles.press, styles.attempt, i === shown && styles.attemptOn)}
                  onClick={() => setPicked(i)}>
                  <span>Try {i + 1}</span>
                  <span {...stylex.props(styles.bars)}>
                    {t.map((v, k) => (
                      <span key={k} {...stylex.props(styles.bar, v < PASS && styles.barMiss, i !== shown && styles.dim)} style={{height: \`\${Math.max(12, (v - 25) * 1.33)}%\`}} />
                    ))}
                  </span>
                  <span {...stylex.props(styles.attemptScore)}>{average(t)}</span>
                </button>
              ))
              .reverse()}
          </section>
        </div>

        <footer {...stylex.props(styles.dock)}>
          <button type="button" disabled={mode !== null} {...stylex.props(styles.press, styles.side, mode === 'listen' && styles.sideOn)} onClick={() => start('listen')}>
            <Icon icon={Volume2Icon} size="md" color="inherit" />
            Listen
          </button>
          <button type="button" aria-label={mode === 'mic' ? 'Listening to you' : 'Say it'} disabled={mode !== null} {...stylex.props(styles.press, styles.mic)} onClick={() => start('mic')}>
            {mode === 'mic' ? (
              <span {...stylex.props(styles.wave)}>
                {[0, 1, 2, 3, 4].map(i => (
                  <span key={i} {...stylex.props(styles.waveBar)} style={{height: 10 + Math.abs(Math.sin(progress * 34 + i * 1.3)) * 28}} />
                ))}
              </span>
            ) : (
              <MicIcon size={36} strokeWidth={2.2} aria-hidden />
            )}
            <svg viewBox="0 0 100 100" aria-hidden {...stylex.props(styles.micRing)}>
              <circle cx="50" cy="50" r="48" fill="none" stroke="var(--color-accent)" strokeWidth="3" pathLength="1" strokeDasharray={\`\${mode === 'mic' ? progress : 0} 1\`} opacity={mode === 'mic' ? 1 : 0} />
            </svg>
          </button>
          <button type="button" aria-pressed={isSlow} disabled={mode !== null} {...stylex.props(styles.press, styles.side, isSlow && styles.sideOn)} onClick={() => setSlow(!isSlow)}>
            <Icon icon={isSlow ? CheckIcon : SnailIcon} size="md" color="inherit" />
            Slow
          </button>
        </footer>
      </main>
    </div>
  );
}
`;export{e as default};