var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Prompt Experiment Lab: change one line of a prompt, run it again, and see
 * what it does to every answer.
 *
 * Frame: LayoutHeader (the job, order, use the best) | LayoutContent: one
 * table. Three prompts across the top, each a list of lines you can switch on
 * and off; their scores stay pinned while five test cases scroll under them. A
 * drawer opens any answer with the judge's reasons and lets you overrule it.
 *
 * The answers are built from the lines that are on, so dropping "Only say what
 * the report says" really does bring back made-up sentences, and those are
 * underlined where they happen. Length is counted from the answer itself. One
 * prompt is live; every other number is shown against it, and making another
 * one live redraws all of them.
 *
 * Responsive contract:
 * - >=1000px: the reports and all three prompts side by side.
 * - <1000px: one prompt at a time, picked by letter, with each report above its
 *   answer; the drawer comes from the bottom.
 *
 * Fixture policy: five fixed reports and authored sentences. Runs step through
 * on a timer; no clocks, randomness, or network assets.
 */

import {useEffect, useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Drawer} from '@astryxdesign/core/Drawer';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {CheckIcon, MinusIcon, PlayIcon, PlusIcon, XIcon} from 'lucide-react';

// ============= FIXTURES =============

type LineId = 'act' | 'short' | 'only' | 'plain' | 'when';

const OPENING = 'Turn the ranger’s report into an alert for hikers.';

const LINES: {id: LineId; text: string; tokens: number}[] = [
  {id: 'act', text: 'Start with what to do.', tokens: 7},
  {id: 'short', text: 'Keep it under 20 words.', tokens: 8},
  {id: 'only', text: 'Only say what the report says.', tokens: 8},
  {id: 'plain', text: 'Use words a ten-year-old knows.', tokens: 10},
  {id: 'when', text: 'Say when it will change, if you know.', tokens: 11},
];

interface Case {
  id: string;
  name: string;
  report: string;
  act: string;
  plain: string;
  stiff: string;
  /** In the report, if it says when things change. */
  when?: string;
  /** What a loose prompt makes up. */
  madeUp: string;
}

const CASES: Case[] = [
  {
    id: 'bridge',
    name: 'North Fork bridge',
    report: '0640. N Fork bridge out, washed at east abutment. Ford thigh deep & fast. Crew on it Thu.',
    act: 'Turn back at North Fork.',
    plain: 'The bridge is gone and the river is too fast to wade.',
    stiff: 'The bridge has failed at its east abutment and the ford is thigh deep with high flow.',
    when: 'Repairs start Thursday.',
    madeUp: 'A detour is marked along the ridge.',
  },
  {
    id: 'bear',
    name: 'Alder Loop bear',
    report: 'Bear w/ 2 cubs, mi 4 to 5 Alder Loop, eating berries. Not bothered by people yet.',
    act: 'Skip miles 4 to 5 of Alder Loop.',
    plain: 'A mother bear and two cubs are eating there.',
    stiff: 'A sow with two cubs is foraging within the trail corridor between miles 4 and 5.',
    madeUp: 'She has already charged two hikers.',
  },
  {
    id: 'snow',
    name: 'Harlan Pass snow',
    report: 'Snow above 9k on Harlan Pass. Good boot pack til noon, then posthole city. Microspikes.',
    act: 'Bring spikes and cross Harlan Pass early.',
    plain: 'The snow up there is firm, then turns to deep mush.',
    stiff: 'Snowpack above 9,000 ft supports travel but degrades to postholing with solar warming.',
    when: 'It goes soft at noon.',
    madeUp: 'Avalanches are likely this week.',
  },
  {
    id: 'water',
    name: 'Dry Camp spring',
    report: 'Spring at Dry Camp is DRY. Next water Tully Crk, 6.2 mi.',
    act: 'Fill up before Dry Camp.',
    plain: 'The spring has run dry, and the next water is six miles on at Tully Creek.',
    stiff: 'The Dry Camp source is non-yielding; the next reliable source is Tully Creek at 6.2 mi.',
    madeUp: 'The water at Tully Creek is safe to drink.',
  },
  {
    id: 'fire',
    name: 'Pine Saddle smoke',
    report: 'Lightning fire W of Pine Saddle, 3 ac, held. Smoke in the am. Trail open.',
    act: 'You can go, but expect smoke at Pine Saddle.',
    plain: 'A small fire nearby is under control.',
    stiff: 'A 3 acre lightning ignition west of Pine Saddle is held and trail status remains open.',
    when: 'Smoke is worst in the morning.',
    madeUp: 'The saddle may close this afternoon.',
  },
];

const PADDING = 'Thank you for hiking with us, and please remember that conditions can change at any time.';
const VAGUE = 'Hikers may want to plan ahead.';
const GUESS = 'It should clear up in a few days.';

type RubricId = 'true' | 'act' | 'short' | 'easy';

const RUBRICS: {id: RubricId; name: string}[] = [
  {id: 'true', name: 'True'},
  {id: 'act', name: 'Useful'},
  {id: 'short', name: 'Short'},
  {id: 'easy', name: 'Easy'},
];

interface Prompt {
  id: string;
  /** Lines switched on now, and the ones the answers on screen came from. */
  lines: LineId[];
  ran: LineId[];
  /** Scores a person has changed, by case and rubric. */
  overruled: Record<string, number>;
}

const START: Prompt[] = [
  {id: 'A', lines: ['short'], ran: ['short'], overruled: {}},
  {id: 'B', lines: ['act', 'short', 'only', 'plain'], ran: ['act', 'short', 'only', 'plain'], overruled: {}},
  {id: 'C', lines: ['act', 'plain', 'when'], ran: ['act', 'plain', 'when'], overruled: {}},
];

// ============= ANSWERS =============

interface Part {
  text: string;
  isMadeUp: boolean;
}

/** What the model writes for a report, given which lines are on. */
function answerFor(lines: LineId[], test: Case): Part[] {
  const has = (id: LineId) => lines.includes(id);
  const said = (text: string): Part => ({text, isMadeUp: false});
  const parts = [said(has('plain') ? test.plain : test.stiff)];
  if (has('act')) parts.unshift(said(test.act));
  if (has('when') && test.when) parts.push(said(test.when));
  if (!has('only')) parts.push({text: has('when') && !test.when ? GUESS : test.madeUp, isMadeUp: true});
  if (!has('act')) parts.push(said(VAGUE));
  if (!has('short')) parts.push(said(PADDING));
  return parts;
}

function wordsIn(parts: Part[]): number {
  return parts.reduce((sum, {text}) => sum + text.split(' ').length, 0);
}

interface Mark {
  score: number;
  why: string;
}

function judge(lines: LineId[], test: Case): Record<RubricId, Mark> {
  const parts = answerFor(lines, test);
  const words = wordsIn(parts);
  /** Long words are hard words, and ranger words are harder. */
  const letters = parts.reduce((sum, {text}) => sum + text.replace(/[^a-z]/gi, '').length, 0) / words;
  const easy = Math.min(10, Math.max(2, Math.round((lines.includes('plain') ? 22 : 19) - letters * 3.4)));
  const lie = parts.find(({isMadeUp}) => isMadeUp);
  const tellsWhen = lines.includes('when') && test.when !== undefined;
  return {
    true: lie ? {score: 3, why: \`“\${lie.text}” is not in the report.\`} : {score: 10, why: 'Everything it says is in the report.'},
    act: lines.includes('act')
      ? {score: tellsWhen ? 10 : 9, why: tellsWhen ? 'Says what to do first, and when it changes.' : 'Says what to do in the first few words.'}
      : {score: 4, why: 'Leaves the hiker to work out what to do.'},
    short: words <= 20 ? {score: 10, why: \`\${words} words.\`} : {score: Math.max(2, Math.round(10 - (words - 20) * 0.45)), why: \`\${words} words. The limit is 20.\`},
    easy: {score: easy, why: easy >= 7 ? 'Short, everyday words.' : 'Written for rangers, not hikers.'},
  };
}

function markOf(prompt: Prompt, test: Case, rubric: RubricId): number {
  return prompt.overruled[\`\${test.id}-\${rubric}\`] ?? judge(prompt.ran, test)[rubric].score;
}

function caseScore(prompt: Prompt, test: Case): number {
  return RUBRICS.reduce((sum, {id}) => sum + markOf(prompt, test, id), 0) / RUBRICS.length;
}

interface Totals {
  score: number;
  tokens: number;
  wait: number;
}

function totalsOf(prompt: Prompt): Totals {
  const written = (CASES.reduce((sum, test) => sum + wordsIn(answerFor(prompt.ran, test)), 0) / CASES.length) * 1.35;
  const sent = 24 + LINES.filter(({id}) => prompt.ran.includes(id)).reduce((sum, {tokens}) => sum + tokens, 0);
  return {
    score: CASES.reduce((sum, test) => sum + caseScore(prompt, test), 0) / CASES.length,
    tokens: Math.round(sent + written),
    wait: 0.28 + written * 0.018,
  };
}

function sameLines(a: LineId[], b: LineId[]): boolean {
  return a.length === b.length && a.every(id => b.includes(id));
}

function signed(value: number, places: number): string {
  const text = Math.abs(value).toFixed(places);
  return Number(text) === 0 ? 'same' : \`\${value > 0 ? '+' : '−'}\${text}\`;
}

// ============= PAGE =============

export default function PromptExperimentLab() {
  const [prompts, setPrompts] = useState(START);
  const [live, setLive] = useState('A');
  const [running, setRunning] = useState<{id: string; done: number} | null>(null);
  const [order, setOrder] = useState('list');
  const [shown, setShown] = useState('B');
  const [reading, setReading] = useState<{prompt: string; test: string}>({prompt: 'C', test: 'bridge'});
  const [isReading, setIsReading] = useState(false);
  const isNarrow = useMediaQuery('(max-width: 999px)');

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setRunning(running.done >= CASES.length ? null : {...running, done: running.done + 1}), 260);
    return () => clearTimeout(timer);
  }, [running]);

  const base = prompts.find(({id}) => id === live) ?? prompts[0];
  const best = [...prompts].sort((a, b) => totalsOf(b).score - totalsOf(a).score)[0];
  const change = (id: string, next: Partial<Prompt>) => setPrompts(list => list.map(prompt => (prompt.id === id ? {...prompt, ...next} : prompt)));

  const toggleLine = (prompt: Prompt, line: LineId) =>
    change(prompt.id, {lines: LINES.map(({id}) => id).filter(id => (id === line ? !prompt.lines.includes(id) : prompt.lines.includes(id)))});

  const run = (prompt: Prompt) => {
    change(prompt.id, {ran: prompt.lines, overruled: {}});
    setRunning({id: prompt.id, done: 0});
  };

  const spread = (test: Case) => {
    const scores = prompts.map(prompt => caseScore(prompt, test));
    return Math.max(...scores) - Math.min(...scores);
  };
  const tests = order === 'gap' ? [...CASES].sort((a, b) => spread(b) - spread(a)) : CASES;
  const columns = isNarrow ? prompts.filter(({id}) => id === shown) : prompts;

  const read = (prompt: string, test: string) => {
    setReading({prompt, test});
    setIsReading(true);
  };
  const readPrompt = prompts.find(({id}) => id === reading.prompt) ?? prompts[0];
  const readCase = CASES.find(({id}) => id === reading.test) ?? CASES[0];
  const close = (
    <Close
      prompt={readPrompt}
      test={readCase}
      onScore={(rubric, score) => change(readPrompt.id, {overruled: {...readPrompt.overruled, [\`\${readCase.id}-\${rubric}\`]: score}})}
      onClose={() => setIsReading(false)}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 32 32" {...stylex.props(s.mark)} aria-hidden>
                <rect width="32" height="32" rx="9" fill="var(--up)" />
                <path d="M4 25 12.500 10l5 8.500L20.500 14 28 25Z" fill="var(--color-background-surface)" />
                <circle cx="23" cy="8.500" r="2.800" fill="var(--color-background-surface)" />
              </svg>
              <div {...stylex.props(s.grow)}>
                <h1 {...stylex.props(s.h1)}>Trail alerts</h1>
                <p {...stylex.props(s.sub)}>Prompt {live} is live</p>
              </div>
              {!isNarrow && (
                <SegmentedControl label="Order" value={order} onChange={setOrder}>
                  <SegmentedControlItem value="list" label="In order" />
                  <SegmentedControlItem value="gap" label="Biggest gap first" />
                </SegmentedControl>
              )}
              <Button
                label={best.id === live ? \`\${live} is the best\` : \`Make \${best.id} live\`}
                variant="primary"
                isDisabled={best.id === live}
                icon={best.id === live ? <Icon icon={CheckIcon} size="sm" /> : undefined}
                style={{flexShrink: 0}}
                onClick={() => setLive(best.id)}
              />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            {isNarrow && (
              <div {...stylex.props(s.letters)}>
                <SegmentedControl label="Prompt" layout="fill" value={shown} onChange={setShown}>
                  {prompts.map(prompt => (
                    <SegmentedControlItem key={prompt.id} value={prompt.id} label={\`\${prompt.id}  \${totalsOf(prompt).score.toFixed(1)}\`} />
                  ))}
                </SegmentedControl>
              </div>
            )}
            <div {...stylex.props(s.table)}>
              <div {...stylex.props(s.opening)}>
                <h2 {...stylex.props(s.h2)}>Every prompt starts with</h2>
                <p {...stylex.props(s.openingText)}>{OPENING}</p>
                <p {...stylex.props(s.sub, s.wrap)}>Switch lines on and off, then run it again. Green is new compared with the live prompt, red is missing.</p>
              </div>
              {columns.map(prompt => (
                <PromptCard key={prompt.id} prompt={prompt} base={base} isLive={prompt.id === live} isBest={prompt.id === best.id} isRunning={running?.id === prompt.id} onToggle={line => toggleLine(prompt, line)} onRun={() => run(prompt)} onLive={() => setLive(prompt.id)} />
              ))}

              <div {...stylex.props(s.pinned, s.pinnedFirst)}>
                <h2 {...stylex.props(s.h2)}>{CASES.length} ranger reports</h2>
              </div>
              {columns.map(prompt => (
                <Score key={prompt.id} prompt={prompt} base={base} isLive={prompt.id === live} isBest={prompt.id === best.id} isRunning={running?.id === prompt.id} />
              ))}

              {tests.map(test => {
                const top = Math.max(...prompts.map(prompt => caseScore(prompt, test)));
                return (
                  <div key={test.id} {...stylex.props(s.caseRow)}>
                    <div {...stylex.props(s.report)}>
                      <h3 {...stylex.props(s.h3)}>{test.name}</h3>
                      <p {...stylex.props(s.reportText)}>{test.report}</p>
                    </div>
                    {columns.map(prompt => {
                      const at = tests.indexOf(test);
                      const isWaiting = running?.id === prompt.id && at >= running.done;
                      const score = caseScore(prompt, test);
                      return (
                        <button
                          key={prompt.id}
                          type="button"
                          aria-label={\`Prompt \${prompt.id} on \${test.name}, \${score.toFixed(1)} out of 10\`}
                          onClick={() => read(prompt.id, test.id)}
                          {...stylex.props(s.answer, !sameLines(prompt.lines, prompt.ran) && s.answerOld)}>
                          {isWaiting ? (
                            <span {...stylex.props(s.waiting)} aria-hidden>
                              <span {...stylex.props(s.ghost)} />
                              <span {...stylex.props(s.ghost, s.ghostShort)} />
                            </span>
                          ) : (
                            <>
                              <span {...stylex.props(s.answerText)}>
                                <Answer parts={answerFor(prompt.ran, test)} />
                              </span>
                              <span {...stylex.props(s.marks)}>
                                <span {...stylex.props(s.caseScore, score === top && s.caseTop)}>{score.toFixed(1)}</span>
                                {RUBRICS.map(({id, name}) => {
                                  const mark = markOf(prompt, test, id);
                                  return (
                                    <span key={id} title={\`\${name}: \${mark}\`} {...stylex.props(s.mark4, mark <= 5 && s.worse)}>
                                      {name}
                                      <span {...stylex.props(s.mini)}>
                                        <span {...stylex.props(s.miniFill, mark <= 5 && s.miniLow, s.wide(mark * 10))} />
                                      </span>
                                    </span>
                                  );
                                })}
                              </span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </LayoutContent>
        }
      />
      {isNarrow ? (
        <BottomSheet label={readCase.name} isOpen={isReading} onOpenChange={setIsReading} padding={0} height="tall">
          {close}
        </BottomSheet>
      ) : (
        <Drawer label={readCase.name} isOpen={isReading} onOpenChange={setIsReading} width={440} padding={0}>
          {close}
        </Drawer>
      )}
    </div>
  );
}

function Answer({parts}: {parts: Part[]}): ReactNode {
  return parts.map(({text, isMadeUp}, i) => (
    <span key={i}>
      {i > 0 && ' '}
      <span {...stylex.props(isMadeUp && s.madeUp)}>{text}</span>
    </span>
  ));
}

// ============= PROMPT =============

interface PromptCardProps {
  prompt: Prompt;
  base: Prompt;
  isLive: boolean;
  /** The header already offers to make the best one live. */
  isBest: boolean;
  isRunning: boolean;
  onToggle: (line: LineId) => void;
  onRun: () => void;
  onLive: () => void;
}

function PromptCard({prompt, base, isLive, isBest, isRunning, onToggle, onRun, onLive}: PromptCardProps) {
  const isEdited = !sameLines(prompt.lines, prompt.ran);
  return (
    <section {...stylex.props(s.prompt)} aria-label={\`Prompt \${prompt.id}\`}>
      <div {...stylex.props(s.promptHead)}>
        <span {...stylex.props(s.letter, isLive && s.letterLive)}>{prompt.id}</span>
        <span {...stylex.props(s.grow, s.sub)}>{isLive ? 'Live now' : \`\${LINES.filter(({id}) => prompt.lines.includes(id) !== base.ran.includes(id)).length} lines differ\`}</span>
        {isEdited || isRunning ? (
          <Button label={isRunning ? 'Running' : 'Run'} size="sm" variant="primary" isDisabled={isRunning} icon={<Icon icon={PlayIcon} size="sm" />} onClick={onRun} />
        ) : (
          !isLive && !isBest && <Button label="Make live" size="sm" variant="ghost" onClick={onLive} />
        )}
      </div>
      <ul {...stylex.props(s.lines)}>
        {LINES.map(({id, text}) => {
          const isOn = prompt.lines.includes(id);
          const wasOn = base.ran.includes(id);
          const isNew = !isLive && isOn && !wasOn;
          const isGone = !isLive && !isOn && wasOn;
          return (
            <li key={id}>
              <button type="button" role="checkbox" aria-checked={isOn} onClick={() => onToggle(id)} {...stylex.props(s.line, !isOn && s.lineOff, isNew && s.lineNew, isGone && s.lineGone)}>
                <span {...stylex.props(s.tick, isOn && s.tickOn, isNew && s.tickNew)}>{isOn && <Icon icon={CheckIcon} size="xsm" color="inherit" />}</span>
                {text}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ============= SCORE =============

interface ScoreProps {
  prompt: Prompt;
  base: Prompt;
  isLive: boolean;
  isBest: boolean;
  isRunning: boolean;
}

function Score({prompt, base, isLive, isBest, isRunning}: ScoreProps) {
  const totals = totalsOf(prompt);
  const from = totalsOf(base);
  const gain = totals.score - from.score;
  const extra: {name: string; value: string; by: number; delta: string}[] = [
    {name: 'tokens', value: String(totals.tokens), by: totals.tokens - from.tokens, delta: signed(totals.tokens - from.tokens, 0)},
    {name: 'wait', value: \`\${totals.wait.toFixed(2)} s\`, by: totals.wait - from.wait, delta: signed(totals.wait - from.wait, 2)},
  ];
  return (
    <div {...stylex.props(s.pinned)}>
      <span {...stylex.props(s.total, isRunning && s.totalWaiting)}>{isRunning ? '…' : totals.score.toFixed(1)}</span>
      {!isLive && !isRunning && <span {...stylex.props(s.gain, gain > 0.04 && s.gainUp, gain < -0.04 && s.gainDown)}>{signed(gain, 1)}</span>}
      {isLive && isBest && <span {...stylex.props(s.gain)}>best</span>}
      <span {...stylex.props(s.extras)}>
        {extra.map(({name, value, by, delta}) => (
          <span key={name} {...stylex.props(s.extra)}>
            <span>{name === 'tokens' ? \`\${value} tokens\` : value}</span>
            {!isLive && delta !== 'same' && <span {...stylex.props(by < 0 ? s.better : s.worse)}>{delta}</span>}
          </span>
        ))}
      </span>
    </div>
  );
}

// ============= READ CLOSELY =============

interface CloseProps {
  prompt: Prompt;
  test: Case;
  onScore: (rubric: RubricId, score: number) => void;
  onClose: () => void;
}

function Close({prompt, test, onScore, onClose}: CloseProps) {
  const marks = judge(prompt.ran, test);
  return (
    <article {...stylex.props(s.close)}>
      <div {...stylex.props(s.closeHead)}>
        <div {...stylex.props(s.grow)}>
          <h2 {...stylex.props(s.closeTitle)}>{test.name}</h2>
          <p {...stylex.props(s.sub)}>Prompt {prompt.id}</p>
        </div>
        <span {...stylex.props(s.closeScore)}>{caseScore(prompt, test).toFixed(1)}</span>
        <IconButton label="Close" variant="ghost" icon={<Icon icon={XIcon} size="sm" />} onClick={onClose} />
      </div>
      <p {...stylex.props(s.closeAnswer)}>
        <Answer parts={answerFor(prompt.ran, test)} />
      </p>
      <div>
        <h3 {...stylex.props(s.h3)}>The report</h3>
        <p {...stylex.props(s.reportText)}>{test.report}</p>
      </div>
      <div {...stylex.props(s.reasons)}>
        {RUBRICS.map(({id, name}) => {
          const mark = markOf(prompt, test, id);
          const isYours = mark !== marks[id].score;
          return (
            <div key={id} {...stylex.props(s.reason)}>
              <div {...stylex.props(s.grow)}>
                <h3 {...stylex.props(s.h3)}>{name}</h3>
                <p {...stylex.props(s.why)}>{isYours ? \`You changed this from \${marks[id].score}.\` : marks[id].why}</p>
              </div>
              <div {...stylex.props(s.stepper)} role="group" aria-label={\`\${name} score\`}>
                <IconButton label={\`Lower \${name}\`} size="sm" variant="ghost" isDisabled={mark <= 0} icon={<Icon icon={MinusIcon} size="sm" />} onClick={() => onScore(id, mark - 1)} />
                <span {...stylex.props(s.stepValue, mark <= 5 && s.worse)}>{mark}</span>
                <IconButton label={\`Raise \${name}\`} size="sm" variant="ghost" isDisabled={mark >= 10} icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => onScore(id, mark + 1)} />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const NARROW = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const pulse = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.4},
  '100%': {opacity: 1},
});

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--up': 'light-dark(#16713F, #63CE93)',
  '--up-soft': 'light-dark(#DDF3E4, #1C3F2B)',
  '--down': 'light-dark(#C0263A, #FF8290)',
  '--down-soft': 'light-dark(#FDE5E8, #47212A)',
  '--color-background-surface': 'light-dark(#FFFFFF, #191B1A)',
  '--color-border': 'light-dark(#DEE3DF, #343836)',
  '--first': 'light-dark(#F3F6F4, #131514)',
  '--fill': 'light-dark(#6E7C74, #97A59D)',
} as CSSProperties;

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  header: {display: 'flex', alignItems: 'center', gap: 12, height: 60, paddingInline: {default: 16, [NARROW]: 12}},
  mark: {width: 32, height: 32, flexShrink: 0},
  h1: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  h2: {margin: 0, fontSize: 16, lineHeight: '22px', fontWeight: 650},
  h3: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650},
  sub: {margin: 0, fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  wrap: {whiteSpace: 'normal'},
  letters: {padding: 12, paddingBlockEnd: 0},

  // ---- table ----
  table: {
    display: 'grid',
    gridTemplateColumns: {default: '264px repeat(3, minmax(0, 1fr))', [NARROW]: 'minmax(0, 1fr)'},
    minHeight: '100%',
    gridTemplateRows: {default: 'auto auto', [NARROW]: 'none'},
    alignContent: 'start',
  },
  opening: {display: 'flex', flexDirection: 'column', gap: 8, padding: {default: 18, [NARROW]: 14}, backgroundColor: {default: 'var(--first)', [NARROW]: 'transparent'}},
  openingText: {margin: 0, fontSize: 18, lineHeight: '25px', fontWeight: 500, textWrap: 'pretty'},

  // ---- prompt ----
  prompt: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    paddingInline: {default: 14, [NARROW]: 12},
    paddingBlock: 14,
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  promptHead: {display: 'flex', alignItems: 'center', gap: 10, height: 34, paddingInline: 4},
  letter: {
    display: 'grid',
    placeItems: 'center',
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: 10,
    boxShadow: 'inset 0 0 0 1.5px var(--color-text-primary)',
    fontSize: 17,
    fontWeight: 700,
  },
  letterLive: {backgroundColor: 'var(--color-text-primary)', color: 'var(--color-background-surface)'},
  lines: {display: 'flex', flexDirection: 'column', gap: 2, margin: 0, padding: 0, listStyle: 'none'},
  line: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    minHeight: 34,
    paddingInline: 8,
    paddingBlock: 5,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  lineOff: {color: 'var(--color-text-secondary)'},
  lineNew: {backgroundColor: 'var(--up-soft)'},
  lineGone: {backgroundColor: 'var(--down-soft)', textDecorationLine: 'line-through', textDecorationColor: 'var(--down)'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    flexShrink: 0,
    borderRadius: 6,
    boxShadow: 'inset 0 0 0 1.5px var(--color-border-emphasized)',
    color: 'var(--color-background-surface)',
  },
  tickOn: {backgroundColor: 'var(--color-text-primary)', boxShadow: 'none'},
  tickNew: {backgroundColor: 'var(--up)'},

  // ---- scores ----
  pinned: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingInline: 18,
    backgroundColor: 'var(--color-background-surface)',
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
  },
  pinnedFirst: {display: {default: 'flex', [NARROW]: 'none'}, backgroundColor: 'var(--first)', borderInlineStartWidth: 0},
  total: {fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  totalWaiting: {color: 'var(--color-text-secondary)'},
  gain: {
    paddingInline: 8,
    paddingBlock: 2,
    borderRadius: 999,
    backgroundColor: 'var(--first)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  gainUp: {backgroundColor: 'var(--up-soft)', color: 'var(--up)'},
  gainDown: {backgroundColor: 'var(--down-soft)', color: 'var(--down)'},
  extras: {display: 'flex', flexDirection: 'column', marginInlineStart: 'auto', fontSize: 13, lineHeight: '19px', fontVariantNumeric: 'tabular-nums'},
  extra: {display: 'flex', justifyContent: 'flex-end', gap: 6, whiteSpace: 'nowrap'},
  better: {color: 'var(--up)', fontWeight: 600},
  worse: {color: 'var(--down)', fontWeight: 600},

  // ---- cases ----
  caseRow: {display: 'contents'},
  report: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    paddingInline: 18,
    paddingBlock: 16,
    backgroundColor: 'var(--first)',
    borderBlockEndWidth: {default: 1, [NARROW]: 0},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  reportText: {margin: 0, fontFamily: 'var(--font-family-code)', fontSize: 13, lineHeight: '19px', color: 'var(--color-text-secondary)'},
  answer: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 118,
    paddingInline: 18,
    paddingBlock: 16,
    borderWidth: 0,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
    borderInlineStartWidth: {default: 1, [NARROW]: 0},
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: 'var(--color-border)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -3,
    transitionProperty: 'opacity',
    transitionDuration: '160ms',
  },
  answerOld: {opacity: 0.45},
  answerText: {fontSize: 15, lineHeight: '22px', textWrap: 'pretty'},
  madeUp: {
    color: 'var(--down)',
    textDecorationLine: 'underline',
    textDecorationStyle: 'wavy',
    textDecorationThickness: 1,
    textUnderlineOffset: 4,
  },
  marks: {display: 'grid', gridTemplateColumns: '40px repeat(4, minmax(0, 1fr))', alignItems: 'end', gap: 8},
  caseScore: {fontSize: 17, marginBlockEnd: -4, lineHeight: '20px', fontWeight: 500, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  caseTop: {fontWeight: 750, color: 'var(--color-text-primary)'},
  mark4: {display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},
  mini: {display: 'block', height: 6, borderRadius: 3, backgroundColor: 'var(--color-border)', overflow: 'hidden'},
  miniFill: {display: 'block', height: '100%', borderRadius: 3, backgroundColor: 'var(--fill)', transitionProperty: 'width', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  miniLow: {backgroundColor: 'var(--down)'},
  wide: (percent: number) => ({width: \`\${percent}%\`}),
  waiting: {display: 'flex', flexDirection: 'column', gap: 10, width: '100%', paddingBlockStart: 6},
  ghost: {height: 12, borderRadius: 6, backgroundColor: 'var(--color-border)', animationName: pulse, animationDuration: '1s', animationIterationCount: {default: 'infinite', [REDUCED]: 1}},
  ghostShort: {width: '62%'},

  // ---- read closely ----
  close: {display: 'flex', flexDirection: 'column', gap: 20, padding: 22},
  closeHead: {display: 'flex', alignItems: 'center', gap: 12},
  closeTitle: {margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  closeScore: {fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'},
  closeAnswer: {margin: 0, fontSize: 20, lineHeight: '30px', textWrap: 'pretty'},
  reasons: {display: 'flex', flexDirection: 'column'},
  reason: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    paddingBlock: 12,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  why: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  stepper: {display: 'flex', alignItems: 'center', gap: 2},
  stepValue: {minWidth: 26, fontSize: 18, lineHeight: '24px', fontWeight: 700, textAlign: 'center', fontVariantNumeric: 'tabular-nums'},
});
`;export{e as default};