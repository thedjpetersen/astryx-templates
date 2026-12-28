var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Flipfocus, a focus timer that is mostly four enormous split-flap digits.
 *
 * Frame: header | minutes over seconds | one tick per minute on the hinge
 * between them | three lengths | play, with five minutes either side.
 *
 * Every digit is two halves. The top half falls, the bottom half lands, and a
 * digit with further to go flips through the ones between. At zero the four flaps
 * spell DONE. The whole screen takes the color of the length you picked.
 *
 * Responsive contract: one 430px column at every width, full height. The flaps
 * take whatever height is left.
 *
 * Color policy: each length has a color. It fills the screen in light mode and
 * lights the digits in dark mode. The flaps are dark in both.
 *
 * Fixture policy: fixed at Thursday, July 9. Time is counted, never read.
 */

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {ChartColumnIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, RotateCcwIcon} from 'lucide-react';

import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';

const BASE = {
  '--page': 'light-dark(#F1EFE9, #1A1A18)',
  '--ink': 'light-dark(#1A1916, #F4F0E6)',
  '--flap': 'light-dark(#22211E, #242320)',
  '--flap-low': 'light-dark(#2B2A26, #2C2B27)',
  '--color-accent': 'light-dark(#1A1916, #F4F0E6)',
  '--color-on-accent': 'light-dark(#FFFFFF, #1A1916)',
};

// ============= PHONE =============

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--page)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--stage)',
    boxShadow: {
      default: 'none',
      '@media (min-width: 480px)': '0 0 0 1px var(--color-border), var(--shadow-high)',
    },
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(4px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  section: {margin: 0, fontSize: '17px', lineHeight: '24px', fontWeight: 650},
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    transitionProperty: 'background-color, border-color, color, opacity, transform',
    transitionDuration: '160ms',
  },
  round: {width: '44px', height: '44px', flexShrink: 0, borderRadius: '22px'},
  cta: {height: '50px', borderRadius: '16px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

/** Sheets stay as wide as the phone, also on a desktop. */
const SHEET = {maxWidth: 430};

// ============= SESSIONS =============

type LengthId = 'focus' | 'break' | 'deep';

const LENGTHS: {id: LengthId; name: string; minutes: number; stage: string; digit: string}[] = [
  {id: 'focus', name: 'Focus', minutes: 25, stage: 'light-dark(#FFC93C, #10100E)', digit: 'light-dark(#FFF6DC, #FFCC45)'},
  {id: 'break', name: 'Break', minutes: 5, stage: 'light-dark(#8EDDBE, #0D110F)', digit: 'light-dark(#E9FBF3, #7FE3BD)'},
  {id: 'deep', name: 'Deep', minutes: 50, stage: 'light-dark(#FF9A6B, #120F0D)', digit: 'light-dark(#FFEFE6, #FF9F73)'},
];

const WEEK = [
  {day: 'Mon', minutes: 75},
  {day: 'Tue', minutes: 50},
  {day: 'Wed', minutes: 100},
  {day: 'Thu', minutes: 50},
  {day: 'Fri', minutes: 0},
];
const TODAY = 3;

const pad = (value: number) => String(value).padStart(2, '0');

function hours(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hour === 0 ? \`\${rest} min\` : rest === 0 ? \`\${hour} hr\` : \`\${hour} hr \${rest} min\`;
}

// ============= FLAP =============

const DRUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FALL = 130;

/** The characters a flap passes on its way: straight there for a countdown, else up to four stops. */
function stops(from: string, to: string): string[] {
  const start = DRUM.indexOf(from);
  const end = DRUM.indexOf(to);
  if (start - end === 1 || (from === '0' && (to === '9' || to === '5'))) return [to];
  const ring = end > 9 ? DRUM.length : 10;
  const distance = (end - (start % ring) + ring) % ring;
  const count = Math.min(4, Math.max(1, distance));
  return Array.from({length: count}, (_, i) => DRUM[(end - count + 1 + i + ring) % ring]);
}

const f = stylex.create({
  flap: {
    position: 'relative',
    minWidth: 0,
    minHeight: 0,
    borderRadius: '22px',
    containerType: 'size',
    perspective: '900px',
    filter: 'drop-shadow(0 2px 0 rgba(0, 0, 0, 0.28)) drop-shadow(0 10px 18px rgba(0, 0, 0, 0.18))',
  },
  half: {
    position: 'absolute',
    insetInline: 0,
    height: 'calc(50% - 1px)',
    overflow: 'hidden',
    color: 'var(--digit)',
    backfaceVisibility: 'hidden',
  },
  top: {top: 0, borderStartStartRadius: '22px', borderStartEndRadius: '22px', backgroundColor: 'var(--flap)', transformOrigin: '50% 100%'},
  bottom: {bottom: 0, borderEndStartRadius: '22px', borderEndEndRadius: '22px', backgroundColor: 'var(--flap-low)', transformOrigin: '50% 0%'},
  char: {
    position: 'absolute',
    insetInline: 0,
    height: '100cqh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: '"Helvetica Neue", Inter, Arial, var(--font-family-body)',
    fontSize: 'min(110cqh, 116cqw)',
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: '-0.04em',
    fontVariantNumeric: 'tabular-nums',
  },
  charTop: {top: 0},
  charBottom: {bottom: 0},
  falling: {
    zIndex: 2,
    animationName: {
      default: stylex.keyframes({from: {transform: 'rotateX(0deg)'}, to: {transform: 'rotateX(-90deg)'}}),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transform: {default: null, '@media (prefers-reduced-motion: reduce)': 'rotateX(-90deg)'},
    animationDuration: \`\${FALL}ms\`,
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
    animationFillMode: 'forwards',
  },
  landing: {
    zIndex: 2,
    animationName: {
      default: stylex.keyframes({
        '0%': {transform: 'rotateX(90deg)'},
        '70%': {transform: 'rotateX(0deg)'},
        '85%': {transform: 'rotateX(12deg)'},
        '100%': {transform: 'rotateX(0deg)'},
      }),
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    animationDuration: \`\${FALL + 110}ms\`,
    animationDelay: \`\${FALL}ms\`,
    animationTimingFunction: 'ease-out',
    animationFillMode: 'both',
  },
  pin: {
    position: 'absolute',
    top: 'calc(50% - 11px)',
    zIndex: 3,
    width: '7px',
    height: '22px',
    borderRadius: '3px',
    backgroundColor: 'var(--stage)',
  },
  pinStart: {insetInlineStart: '-1px'},
  pinEnd: {insetInlineEnd: '-1px'},
});

function Flap({target, delay}: {target: string; delay: number}) {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [pair, setPair] = useState({from: target, to: target, turn: 0});
  const shown = useRef(target);
  useEffect(() => {
    if (shown.current === target) return undefined;
    const path = isStill ? [target] : stops(shown.current, target);
    const timers = path.map((char, i) =>
      setTimeout(
        () => {
          const from = shown.current;
          shown.current = char;
          setPair(old => ({from, to: char, turn: old.turn + 1}));
        },
        (path.length > 1 ? delay : 0) + i * (FALL + 50),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [target, delay, isStill]);

  return (
    <div {...stylex.props(f.flap)}>
      <div {...stylex.props(f.half, f.top)}>
        <span {...stylex.props(f.char, f.charTop)}>{pair.to}</span>
      </div>
      <div {...stylex.props(f.half, f.bottom)}>
        <span {...stylex.props(f.char, f.charBottom)}>{pair.from}</span>
      </div>
      <div key={\`a\${pair.turn}\`} {...stylex.props(f.half, f.top, f.falling)}>
        <span {...stylex.props(f.char, f.charTop)}>{pair.from}</span>
      </div>
      <div key={\`b\${pair.turn}\`} {...stylex.props(f.half, f.bottom, f.landing)}>
        <span {...stylex.props(f.char, f.charBottom)}>{pair.to}</span>
      </div>
      <span {...stylex.props(f.pin, f.pinStart)} />
      <span {...stylex.props(f.pin, f.pinEnd)} />
    </div>
  );
}

// ============= STYLES =============

const s = stylex.create({
  stage: {
    backgroundColor: 'var(--stage)',
    color: 'var(--ink)',
    transitionProperty: 'background-color',
    transitionDuration: '420ms',
  },
  brand: {display: 'flex', alignItems: 'center', gap: '10px'},
  ghost: {
    display: 'grid',
    placeItems: 'center',
    color: 'var(--ink)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127, 120, 100, 0.2)'}},
    outlineColor: 'var(--ink)',
  },
  board: {
    flexGrow: 1,
    minHeight: '260px',
    maxHeight: '520px',
    display: 'grid',
    gridTemplateRows: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    gap: '14px',
    paddingInline: '16px',
    paddingBlockStart: '4px',
  },
  pairRow: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px'},
  ticks: {display: 'flex', alignItems: 'center', gap: '3px', height: '16px', paddingInline: '2px'},
  tick: {
    flexGrow: 1,
    height: '6px',
    borderRadius: '3px',
    backgroundColor: 'var(--ink)',
    opacity: 0.2,
    transitionProperty: 'opacity, height',
    transitionDuration: '240ms',
  },
  tickOn: {opacity: 1, height: '16px'},
  lengths: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '4px',
    flexShrink: 0,
    paddingInline: '16px',
    paddingBlockStart: '18px',
  },
  length: {
    height: '48px',
    borderRadius: '24px',
    textAlign: 'center',
    fontSize: '16px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    outlineColor: 'var(--ink)',
    backgroundColor: {default: 'transparent', '@media (hover: hover)': {default: 'transparent', ':hover': 'rgba(127, 120, 100, 0.18)'}},
  },
  lengthOn: {boxShadow: 'inset 0 0 0 2px var(--ink)'},
  controls: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    flexShrink: 0,
    paddingBlock: '18px 10px',
  },
  nudge: {
    justifySelf: 'center',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    width: '84px',
    height: '56px',
    borderRadius: '28px',
    fontSize: '18px',
    fontWeight: 650,
    fontVariantNumeric: 'tabular-nums',
    opacity: {default: 1, ':disabled': 0.35},
  },
  play: {
    display: 'grid',
    placeItems: 'center',
    width: '88px',
    height: '88px',
    borderRadius: '44px',
    backgroundColor: 'var(--ink)',
    color: 'var(--stage)',
    outlineColor: 'var(--ink)',
    outlineOffset: '4px',
    transform: {default: 'none', ':active': 'scale(0.94)'},
  },
  playIcon: {
    gridArea: '1 / 1',
    transitionProperty: 'transform, opacity',
    transitionDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  playGone: {opacity: 0, transform: 'scale(0.4) rotate(-40deg)'},
  foot: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '56px',
    paddingBlockEnd: 'max(10px, env(safe-area-inset-bottom))',
  },
  skip: {
    height: '44px',
    paddingInline: '18px',
    borderRadius: '22px',
    fontSize: '15px',
    fontWeight: 550,
    outlineColor: 'var(--ink)',
    fontVariantNumeric: 'tabular-nums',
  },
  bars: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', alignItems: 'end', height: '190px'},
  day: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', height: '100%', fontSize: '14px'},
  bar: {
    width: '100%',
    minHeight: '4px',
    borderRadius: '10px',
    backgroundColor: 'var(--flap)',
    transitionProperty: 'height',
    transitionDuration: '320ms',
  },
  barNow: {backgroundColor: '#F2B200'},
  barText: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
});

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect x="2" y="1" width="26" height="13" rx="4" fill="var(--ink)" />
      <rect x="2" y="16" width="26" height="13" rx="4" fill="var(--ink)" />
      <path d="M11 9.500h8M15 9.500V25" stroke="var(--stage)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ============= PAGE =============

export default function MobileFlipCountdownTimer() {
  const [lengthId, setLengthId] = useState<LengthId>('focus');
  const [total, setTotal] = useState(25 * 60);
  const [left, setLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [sessions, setSessions] = useState(2);
  const [minutes, setMinutes] = useState(WEEK[TODAY].minutes);
  const [isWeekOpen, setIsWeekOpen] = useState(false);
  const banked = useRef(false);

  const length = LENGTHS.find(each => each.id === lengthId)!;
  const isDone = left === 0;

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => setLeft(now => Math.max(0, now - 1)), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (!isDone || banked.current) return;
    banked.current = true;
    setIsRunning(false);
    if (lengthId !== 'break') {
      setSessions(count => count + 1);
      setMinutes(sum => sum + Math.round(total / 60));
    }
  }, [isDone, lengthId, total]);

  const load = (id: LengthId, isStarting = false) => {
    const next = LENGTHS.find(each => each.id === id)!;
    banked.current = false;
    setLengthId(id);
    setTotal(next.minutes * 60);
    setLeft(next.minutes * 60);
    setIsRunning(isStarting);
  };

  const nudge = (by: number) => {
    const next = Math.max(60, Math.min(95 * 60, left + by));
    setTotal(sum => Math.max(60, sum + next - left));
    setLeft(next);
  };

  const chars = isDone ? 'DONE' : \`\${pad(Math.floor(left / 60))}\${pad(left % 60)}\`;
  const tickCount = Math.max(1, Math.round(total / 60));
  const spent = total - left;
  const week = WEEK.map((each, i) => (i === TODAY ? {...each, minutes} : each));
  const tallest = Math.max(...week.map(each => each.minutes));
  const isFresh = left === total;

  const theme = {...BASE, '--stage': length.stage, '--digit': length.digit} as CSSProperties;

  return (
    <div {...stylex.props(shell.page)} style={theme}>
      <div {...stylex.props(shell.phone, s.stage)}>
        <header {...stylex.props(shell.header)}>
          <div {...stylex.props(shell.grow, s.brand)}>
            <Mark />
            <Heading level={1} xstyle={shell.section} style={{color: 'inherit'}}>
              Flipfocus
            </Heading>
          </div>
          {!isFresh && (
            <IconButton
              label="Start over"
              variant="ghost"
              icon={<Icon icon={RotateCcwIcon} size="md" />}
              xstyle={[shell.round, s.ghost]}
              onClick={() => load(lengthId)}
            />
          )}
          <IconButton
            label="This week"
            variant="ghost"
            icon={<Icon icon={ChartColumnIcon} size="md" />}
            xstyle={[shell.round, s.ghost]}
            onClick={() => setIsWeekOpen(true)}
          />
        </header>

        <main {...stylex.props(s.board)}>
          <div
            role="timer"
            aria-label={isDone ? 'Done' : \`\${Math.floor(left / 60)} minutes \${left % 60} seconds left\`}
            style={{display: 'contents'}}>
            <div aria-hidden="true" {...stylex.props(s.pairRow)}>
              <Flap target={chars[0]} delay={0} />
              <Flap target={chars[1]} delay={60} />
            </div>
            <div aria-hidden="true" {...stylex.props(s.ticks)}>
              {Array.from({length: tickCount}, (_, i) => (
                <span key={i} {...stylex.props(s.tick, spent >= i * 60 + 1 && s.tickOn)} />
              ))}
            </div>
            <div aria-hidden="true" {...stylex.props(s.pairRow)}>
              <Flap target={chars[2]} delay={120} />
              <Flap target={chars[3]} delay={180} />
            </div>
          </div>
        </main>

        <div role="group" aria-label="Length" {...stylex.props(s.lengths)}>
          {LENGTHS.map(each => (
            <button
              key={each.id}
              type="button"
              aria-pressed={each.id === lengthId}
              {...stylex.props(shell.tap, s.length, each.id === lengthId && s.lengthOn)}
              onClick={() => load(each.id)}>
              {each.name} {each.minutes}
            </button>
          ))}
        </div>

        <div {...stylex.props(s.controls)}>
          <button
            type="button"
            aria-label="Five minutes less"
            disabled={isDone || left <= 60}
            {...stylex.props(shell.tap, s.ghost, s.nudge)}
            style={{display: 'flex'}}
            onClick={() => nudge(-300)}>
            <Icon icon={MinusIcon} size="md" />5
          </button>
          <button
            type="button"
            aria-label={isDone ? (lengthId === 'break' ? 'Start focusing' : 'Start a break') : isRunning ? 'Pause' : 'Start'}
            {...stylex.props(shell.tap, s.play)}
            onClick={() => (isDone ? load(lengthId === 'break' ? 'focus' : 'break', true) : setIsRunning(!isRunning))}>
            <span {...stylex.props(s.playIcon, isRunning && s.playGone)}>
              <PlayIcon size={38} fill="currentColor" strokeWidth={1.5} style={{display: 'block', marginInlineStart: 4}} />
            </span>
            <span {...stylex.props(s.playIcon, !isRunning && s.playGone)}>
              <PauseIcon size={38} fill="currentColor" strokeWidth={1.5} style={{display: 'block'}} />
            </span>
          </button>
          <button
            type="button"
            aria-label="Five minutes more"
            disabled={isDone}
            {...stylex.props(shell.tap, s.ghost, s.nudge)}
            style={{display: 'flex'}}
            onClick={() => nudge(300)}>
            <Icon icon={PlusIcon} size="md" />5
          </button>
        </div>

        <footer aria-live="polite" {...stylex.props(s.foot)}>
          {isDone ? (
            <button
              type="button"
              {...stylex.props(shell.tap, s.skip, s.ghost)}
              onClick={() => load(lengthId === 'break' ? 'focus' : 'break', true)}>
              {lengthId === 'break' ? 'Back to focus' : \`\${sessions} sessions today. Take a break?\`}
            </button>
          ) : left > 5 ? (
            <button
              type="button"
              {...stylex.props(shell.tap, s.skip, s.ghost)}
              onClick={() => {
                setLeft(5);
                setIsRunning(true);
              }}>
              Skip to the last 5 seconds
            </button>
          ) : (
            <span {...stylex.props(shell.body)}>Nearly there</span>
          )}
        </footer>
      </div>

      <BottomSheet isOpen={isWeekOpen} onOpenChange={setIsWeekOpen} label="This week" height="hug" padding={5} style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {hours(week.reduce((sum, each) => sum + each.minutes, 0))} this week
            </Heading>
            <p {...stylex.props(shell.note)}>
              {hours(minutes)} today, in {sessions} sessions
            </p>
          </div>
          <div {...stylex.props(s.bars)}>
            {week.map((each, i) => (
              <div key={each.day} {...stylex.props(s.day)}>
                <span {...stylex.props(s.barText)}>{each.minutes === 0 ? '' : each.minutes}</span>
                <span
                  {...stylex.props(s.bar, i === TODAY && s.barNow)}
                  style={{height: \`\${(each.minutes / tallest) * 74}%\`}}
                />
                {i === TODAY ? 'Today' : each.day}
              </div>
            ))}
          </div>
          <Button label="Done" variant="secondary" width="100%" xstyle={shell.cta} onClick={() => setIsWeekOpen(false)} />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};