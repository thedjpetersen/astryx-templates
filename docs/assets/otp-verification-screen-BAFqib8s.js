var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * OTP Verification Screen: Northbeam, a fictional bank whose mark is a
 * lighthouse. The light on the shore points at the digit you are typing.
 *
 * Frame: one centered column over a full-page sea. Six 64px boxes sit on top of
 * a single real input, so paste, autofill, and the arrow keys all work. The boat
 * comes one length closer to shore with every digit.
 *
 * States, all reachable by typing: entering, checking (the light sweeps), wrong
 * (three tries), locked (ask for a new code), and in (the light fills the sky).
 * Resend waits out a 24-second countdown and makes the old code useless. Change
 * the address in place without losing the page.
 *
 * Responsive contract:
 * - >560px: 64px boxes; 330px of shore.
 * - <=560px: 48px boxes; 250px of shore. Nothing is removed.
 *
 * Fixture policy: codes and the countdown are fixed; no real clock or network.
 */

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';

// ============= FIXTURES =============

const CODES = ['724913', '308651', '591204'];
const SIZE = 6;
const TRIES = 3;
const WAIT = 24;
const ADDRESS = 'dana@brightfield.co';

type Phase = 'typing' | 'checking' | 'wrong' | 'locked' | 'in';

const isAddress = (value: string) => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(value.trim());
const spaced = (code: string) => \`\${code.slice(0, 3)} \${code.slice(3)}\`;

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const PHONE = '@media (max-width: 560px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#23557F, #93C6EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06243B)',
  '--color-text-accent': 'light-dark(#1D4D75, #A5D1F3)',
  '--color-background-body': 'light-dark(#E6F0F6, #0B1826)',
  '--color-background-surface': 'light-dark(#FFFFFF, #16283B)',
  '--color-text-primary': 'light-dark(#10273A, #EDF5FB)',
  '--color-text-secondary': 'light-dark(#43596B, #A9BDCE)',
  '--color-neutral': 'light-dark(rgba(35, 85, 127, 0.1), rgba(147, 198, 238, 0.14))',
  '--nb-sky-1': 'light-dark(#DCEAF3, #081320)',
  '--nb-sky-2': 'light-dark(#F7EADB, #17304A)',
  '--nb-sky-in': 'light-dark(#FFE9B8, #4A4632)',
  '--nb-box': 'light-dark(#FFFFFF, #14273A)',
  '--nb-edge': 'light-dark(#B8CBD9, #35506A)',
  '--nb-bad': 'light-dark(#B3303A, #FF9AA0)',
  '--nb-bad-box': 'light-dark(#FFF1F0, #3A1F2A)',
  '--nb-beam': 'light-dark(#FFCB57, rgba(255, 227, 160, 0.62))',
  '--nb-lamp': 'light-dark(#FFC23D, #FFF0C4)',
  '--nb-far': 'light-dark(#B9CFDC, #14283C)',
  '--nb-sea-1': 'light-dark(#7FAAC3, #12304A)',
  '--nb-sea-2': 'light-dark(#578CAB, #0E263C)',
  '--nb-sea-3': 'light-dark(#38708F, #0A1D2F)',
  '--nb-rock-1': 'light-dark(#3C5262, #263C50)',
  '--nb-rock-2': 'light-dark(#2B3D4B, #1A2C3D)',
  '--nb-tower': 'light-dark(#FFFDF8, #D8E4EE)',
  '--nb-band': 'light-dark(#C8443F, #C2504C)',
  '--nb-cap': 'light-dark(#2B3D4B, #0A1826)',
  '--nb-sail': 'light-dark(#FFFFFF, #C9D8E4)',
  '--nb-hull': 'light-dark(#C8443F, #C2504C)',
} as CSSProperties;

const shake = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0)'},
  '20%': {transform: 'translateX(-9px)'},
  '45%': {transform: 'translateX(8px)'},
  '70%': {transform: 'translateX(-4px)'},
});
const blink = stylex.keyframes({'0%, 55%': {opacity: 1}, '60%, 100%': {opacity: 0}});
const sweep = stylex.keyframes({
  '0%, 100%': {rotate: '-34deg'},
  '50%': {rotate: '34deg'},
});
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  page: {
    position: 'relative',
    isolation: 'isolate',
    overflow: 'hidden',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100dvh',
    paddingBlockEnd: {default: 330, [PHONE]: 250},
    backgroundColor: 'var(--color-background-body)',
    backgroundImage: 'linear-gradient(180deg, var(--nb-sky-1), var(--nb-sky-2) 78%)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },
  flood: {
    position: 'absolute',
    inset: 0,
    zIndex: -3,
    backgroundImage: 'radial-gradient(120% 90% at 50% 78%, var(--nb-sky-in), transparent)',
    opacity: 0,
    transitionProperty: 'opacity',
    transitionDuration: {default: '700ms', [REDUCED]: '0ms'},
  },
  floodOn: {opacity: 1},

  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 72,
    paddingInline: {default: 28, [PHONE]: 16},
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  column: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: {default: 'center', [PHONE]: 'flex-start'},
    boxSizing: 'border-box',
    width: '100%',
    paddingInline: 16,
    paddingBlockStart: {default: 0, [PHONE]: 20},
    textAlign: 'center',
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 44, [PHONE]: 32},
    lineHeight: {default: '52px', [PHONE]: '38px'},
    fontWeight: 700,
    letterSpacing: '-0.035em',
    textWrap: 'balance',
    outline: 'none',
  },
  line: {
    margin: 0,
    marginBlockStart: 10,
    maxWidth: 440,
    fontSize: 17,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
    textWrap: 'balance',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap'},
  link: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-text-accent)',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
    textDecorationLine: {default: 'none', [HOVER]: {default: 'none', ':hover': 'underline'}},
    textUnderlineOffset: 3,
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  change: {
    display: 'flex',
    gap: 8,
    width: '100%',
    maxWidth: 440,
    marginBlockStart: 16,
    textAlign: 'start',
  },
  grow: {flexGrow: 1, minWidth: 0},

  // ---- code ----
  code: {
    position: 'relative',
    display: 'flex',
    gap: {default: 10, [PHONE]: 8},
    marginBlockStart: {default: 32, [PHONE]: 28},
  },
  codeBad: {animationName: {default: shake, [REDUCED]: 'none'}, animationDuration: '380ms'},
  box: {
    display: 'grid',
    placeItems: 'center',
    width: {default: 64, [PHONE]: 48},
    height: {default: 76, [PHONE]: 62},
    boxSizing: 'border-box',
    borderRadius: {default: 16, [PHONE]: 13},
    borderWidth: 1.5,
    borderStyle: 'solid',
    borderColor: 'var(--nb-edge)',
    backgroundColor: 'var(--nb-box)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [PHONE]: 28},
    lineHeight: 1,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    transitionProperty: 'border-color, box-shadow',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  boxMid: {marginInlineEnd: {default: 14, [PHONE]: 4}},
  boxOn: {
    borderColor: 'var(--color-accent)',
    boxShadow: '0 0 0 3px color-mix(in srgb, var(--color-accent) 28%, transparent)',
  },
  boxBad: {borderColor: 'var(--nb-bad)', backgroundColor: 'var(--nb-bad-box)', color: 'var(--nb-bad)'},
  caret: {
    width: 2,
    height: '44%',
    borderRadius: 1,
    backgroundColor: 'var(--color-accent)',
    animationName: {default: blink, [REDUCED]: 'none'},
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
  },
  real: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 0,
    opacity: 0,
    // 16px keeps phones from zooming in on focus.
    fontSize: 16,
    cursor: 'text',
  },
  below: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 14,
    minHeight: 92,
    marginBlockStart: 20,
    fontSize: 16,
    lineHeight: '24px',
  },
  bad: {fontWeight: 600, color: 'var(--nb-bad)'},
  quiet: {color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  fill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingInlineStart: 12,
    paddingInlineEnd: 18,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-low)',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    cursor: 'pointer',
    outlineOffset: 2,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    transform: {default: 'none', ':active': 'scale(0.97)'},
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '320ms',
  },
  fillCode: {fontWeight: 700, fontVariantNumeric: 'tabular-nums'},
  in: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '520ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  again: {marginBlockStart: 24},

  // ---- shore ----
  shore: {
    position: 'absolute',
    zIndex: -1,
    insetInline: 0,
    insetBlockEnd: 0,
    width: '100%',
    height: {default: 330, [PHONE]: 250},
    display: 'block',
  },
  boat: {
    transitionProperty: 'transform',
    transitionDuration: {default: '900ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
  },
  beam: {
    position: 'absolute',
    zIndex: -2,
    width: 150,
    marginInlineStart: -75,
    transformOrigin: 'bottom center',
    clipPath: 'polygon(46% 100%, 54% 100%, 100% 0, 0 0)',
    backgroundImage:
      'linear-gradient(0deg, var(--nb-beam), color-mix(in srgb, var(--nb-beam) 45%, transparent) 70%, transparent)',
    opacity: 0.62,
    transitionProperty: 'rotate, height, opacity',
    transitionDuration: {default: '260ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  beamSweep: {
    animationName: {default: sweep, [REDUCED]: 'none'},
    animationDuration: '1000ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  beamIn: {opacity: 0},
});

// ============= DRAWINGS =============

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--color-accent)" />
      <path d="M16 10 3 4.5v9z" fill="var(--color-on-accent)" opacity="0.45" />
      <path d="m16 10 13-5.5v9z" fill="var(--color-on-accent)" opacity="0.45" />
      <path d="M13.5 8h5v4h-5zM13 13.5h6L20.5 27h-9z" fill="var(--color-on-accent)" />
    </svg>
  );
}

function Mail() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <rect x="1" y="4" width="22" height="16" rx="5" fill="var(--color-accent)" />
      <path
        d="m5.5 9 6.5 5 6.5-5"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The lamp sits at (600, 74) in this drawing; the beam is aimed from there. */
function Shore({
  count,
  isLit,
  lampRef,
}: {
  count: number;
  isLit: boolean;
  lampRef: React.RefObject<SVGCircleElement | null>;
}) {
  return (
    <svg
      viewBox="0 0 1200 330"
      preserveAspectRatio="xMidYMax slice"
      overflow="visible"
      aria-hidden="true"
      {...stylex.props(s.shore)}>
      <path
        d="M-900 214c220-40 380-12 560-34s340-34 520-2 380 18 560-6 420-22 660 14 420 20 700 0v144H-900z"
        fill="var(--nb-far)"
      />
      <path d="M-900 232H2100v98H-900z" fill="var(--nb-sea-1)" />
      <g style={{transform: \`translateX(\${isLit ? 162 : 34 + count * 18}px)\`}} {...stylex.props(s.boat)}>
        <path d="M355 178v48h-30z" fill="var(--nb-sail)" />
        <path d="M360 186l20 40h-20z" fill="var(--nb-sail)" opacity="0.8" />
        <path d="M316 230h74l-12 18h-50z" fill="var(--nb-hull)" />
      </g>
      <path
        d="M-900 252q30-10 60 0t60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0 60 0V330H-900z"
        fill="var(--nb-sea-2)"
      />
      <path d="M494 330c4-40 28-64 58-72l16-16h66l22 20c30 6 48 30 54 68z" fill="var(--nb-rock-1)" />
      <path d="M600 242h34l22 20c30 6 48 30 54 68h-88z" fill="var(--nb-rock-2)" />
      <path d="M584 98h32l12 146h-56z" fill="var(--nb-tower)" />
      <path d="M581 134h38l2.8 34h-43.6zM575.4 202h49.2l2.8 34h-54.8z" fill="var(--nb-band)" />
      <path d="M602 98h14l12 146h-24z" fill="var(--nb-cap)" opacity="0.14" />
      <path d="M594 244v-18a6 6 0 0 1 12 0v18z" fill="var(--nb-cap)" />
      <path d="M577 92h46v8h-46z" fill="var(--nb-cap)" />
      <path d="M586 60h28v32h-28z" fill="var(--nb-lamp)" opacity="0.5" />
      <circle ref={lampRef} cx="600" cy="75" r="9" fill="var(--nb-lamp)" />
      <path d="M586 60h2.6v32H586zM611.4 60h2.6v32h-2.6z" fill="var(--nb-cap)" />
      <path d="M581 61c3-13 10-20 19-21 9 1 16 8 19 21zM598.5 30h3v12h-3z" fill="var(--nb-cap)" />
      <path
        d="M-900 294q40-13 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0V330H-900z"
        fill="var(--nb-sea-3)"
      />
    </svg>
  );
}

// ============= PAGE =============

export default function OtpVerificationScreen() {
  const [code, setCode] = useState('');
  const [caret, setCaret] = useState(0);
  const [isFocused, setIsFocused] = useState(true);
  const [phase, setPhase] = useState<Phase>('typing');
  const [tries, setTries] = useState(TRIES);
  const [sent, setSent] = useState(0);
  const [wait, setWait] = useState(WAIT);
  const [isResent, setIsResent] = useState(false);
  const [address, setAddress] = useState(ADDRESS);
  const [draft, setDraft] = useState<string | null>(null);
  const [isDraftBad, setIsDraftBad] = useState(false);
  const [aim, setAim] = useState<{x: number; y: number; turn: number; reach: number} | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);
  const boxesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lampRef = useRef<SVGCircleElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const answer = CODES[sent % CODES.length];
  const active = Math.min(caret, SIZE - 1);
  const isIn = phase === 'in';
  const isChanging = draft !== null;

  // ---- aim the light ----
  const point = useCallback(() => {
    const page = pageRef.current?.getBoundingClientRect();
    const lamp = lampRef.current?.getBoundingClientRect();
    const box = boxesRef.current?.children[active]?.getBoundingClientRect();
    if (!page || !lamp || !box) return;
    const x = lamp.left + lamp.width / 2 - page.left;
    const y = lamp.top + lamp.height / 2 - page.top;
    const dx = box.left + box.width / 2 - page.left - x;
    const dy = y - (box.top + box.height / 2 - page.top);
    setAim({x, y, turn: (Math.atan2(dx, dy) * 180) / Math.PI, reach: Math.hypot(dx, dy) + box.height * 0.7});
  }, [active]);
  useLayoutEffect(() => {
    point();
    window.addEventListener('resize', point);
    void document.fonts?.ready.then(point);
    return () => window.removeEventListener('resize', point);
  }, [point, phase, isChanging, address, isResent]);

  // ---- countdown and checking ----
  useEffect(() => {
    if (wait <= 0 || isIn) return;
    const id = window.setTimeout(() => setWait(was => was - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait, isIn]);
  useEffect(() => {
    if (phase !== 'checking') return;
    const id = window.setTimeout(() => {
      if (code === answer) {
        setPhase('in');
        return;
      }
      const left = tries - 1;
      setTries(left);
      setPhase(left > 0 ? 'wrong' : 'locked');
      setCaret(0);
      inputRef.current?.setSelectionRange(0, SIZE);
    }, 1100);
    return () => window.clearTimeout(id);
  }, [phase, code, answer, tries]);
  useEffect(() => {
    if (isIn) titleRef.current?.focus();
  }, [isIn]);

  const type = (value: string, at?: number) => {
    const digits = value.replace(/\\D/g, '').slice(0, SIZE);
    setCode(digits);
    setCaret(at ?? digits.length);
    setIsResent(false);
    setPhase(digits.length === SIZE ? 'checking' : 'typing');
  };
  const syncCaret = () => setCaret(inputRef.current?.selectionStart ?? code.length);
  const resend = () => {
    setSent(was => was + 1);
    setCode('');
    setCaret(0);
    setTries(TRIES);
    setPhase('typing');
    setWait(WAIT);
    setIsResent(true);
    inputRef.current?.focus();
  };
  const saveAddress = () => {
    if (draft === null) return;
    if (!isAddress(draft)) {
      setIsDraftBad(true);
      return;
    }
    if (draft.trim() !== address) {
      setAddress(draft.trim());
      resend();
    }
    setDraft(null);
    setIsDraftBad(false);
  };

  const canType = phase !== 'checking' && phase !== 'locked';
  const isBad = phase === 'wrong' || phase === 'locked';
  const canFill = code === '' && phase === 'typing' && !isChanging;

  return (
    <div ref={pageRef} style={brandVars} {...stylex.props(s.page)}>
      <div aria-hidden="true" {...stylex.props(s.flood, isIn && s.floodOn)} />
      <header {...stylex.props(s.brand)}>
        <Logo />
        Northbeam
      </header>

      <main {...stylex.props(s.column)}>
        {isIn ? (
          <div {...stylex.props(s.in)}>
            <h1 ref={titleRef} tabIndex={-1} {...stylex.props(s.title)}>
              Welcome ashore, Dana
            </h1>
            <p {...stylex.props(s.line)}>This device is trusted for 30 days.</p>
            <div {...stylex.props(s.again)}>
              <Button
                label="Sign in again"
                size="lg"
                variant="primary"
                onClick={() => {
                  setPhase('typing');
                  setCode('');
                  setCaret(0);
                  setTries(TRIES);
                  setWait(WAIT);
                  setIsResent(false);
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <h1 {...stylex.props(s.title)}>Check your email</h1>
            {isChanging ? (
              <form
                noValidate
                onSubmit={event => {
                  event.preventDefault();
                  saveAddress();
                }}
                {...stylex.props(s.change)}>
                <div {...stylex.props(s.grow)}>
                  <TextInput
                    label="Send the code to"
                    isLabelHidden
                    type="email"
                    size="lg"
                    width="100%"
                    hasAutoFocus
                    autoComplete="email"
                    value={draft}
                    status={
                      isDraftBad ? {type: 'error', message: 'That address is missing something'} : undefined
                    }
                    onChange={value => {
                      setDraft(value);
                      setIsDraftBad(false);
                    }}
                  />
                </div>
                <Button type="submit" label="Send code" size="lg" variant="primary" />
              </form>
            ) : (
              <p {...stylex.props(s.line)}>
                We sent six digits to <span {...stylex.props(s.strong)}>{address}</span>.{' '}
                <button type="button" onClick={() => setDraft(address)} {...stylex.props(s.link)}>
                  Change it
                </button>
              </p>
            )}

            <div {...stylex.props(s.code, isBad && s.codeBad)}>
              <div ref={boxesRef} aria-hidden="true" style={{display: 'contents'}}>
                {Array.from({length: SIZE}, (_, i) => {
                  const isOn = canType && isFocused && i === active;
                  return (
                    <span
                      key={i}
                      {...stylex.props(s.box, i === 2 && s.boxMid, isOn && s.boxOn, isBad && s.boxBad)}>
                      {code[i] ?? (isOn ? <span {...stylex.props(s.caret)} /> : null)}
                    </span>
                  );
                })}
              </div>
              <input
                ref={inputRef}
                // The page has one job, so the one field starts focused.
                autoFocus
                aria-label="Six-digit code"
                aria-invalid={isBad}
                aria-describedby="nb-status"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={SIZE + 1}
                value={code}
                readOnly={!canType}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onSelect={syncCaret}
                onChange={event => type(event.target.value, event.target.selectionStart ?? undefined)}
                onPaste={event => {
                  event.preventDefault();
                  if (canType) type(event.clipboardData.getData('text'));
                }}
                {...stylex.props(s.real)}
              />
            </div>

            <div {...stylex.props(s.below)}>
              <span id="nb-status" role="status" {...stylex.props(isBad ? s.bad : s.quiet)}>
                {phase === 'checking' && 'Checking'}
                {phase === 'wrong' &&
                  \`That code didn’t match. \${tries === 1 ? '1 try' : \`\${tries} tries\`} left.\`}
                {phase === 'locked' && 'That was the last try for this code.'}
                {phase === 'typing' && isResent && 'New code sent. The old one no longer works.'}
                {phase === 'typing' && !isResent && wait > 0 && (
                  <span aria-hidden="true">You can ask for another in {wait} seconds</span>
                )}
                {phase === 'typing' && !isResent && wait === 0 && (
                  <>
                    Nothing there?{' '}
                    <button type="button" onClick={resend} {...stylex.props(s.link)}>
                      Send another
                    </button>
                  </>
                )}
              </span>
              {phase === 'locked' && (
                <Button label="Send a new code" size="lg" variant="primary" onClick={resend} />
              )}
              {canFill && (
                <button
                  key={answer}
                  type="button"
                  onClick={() => {
                    type(answer);
                    inputRef.current?.focus();
                  }}
                  {...stylex.props(s.fill)}>
                  <Mail />
                  <span>
                    Fill in <span {...stylex.props(s.fillCode)}>{spaced(answer)}</span>
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </main>

      {aim && (
        <div
          aria-hidden="true"
          style={{
            left: aim.x,
            top: aim.y - aim.reach,
            height: aim.reach,
            rotate: phase === 'checking' ? undefined : \`\${aim.turn}deg\`,
          }}
          {...stylex.props(s.beam, phase === 'checking' && s.beamSweep, isIn && s.beamIn)}
        />
      )}
      <Shore count={code.length} isLit={isIn} lampRef={lampRef} />
    </div>
  );
}
`;export{e as default};