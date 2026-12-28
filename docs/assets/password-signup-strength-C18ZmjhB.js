var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Signup with Password Strength: joining Basecoat, a fictional paint company's
 * color tool. Beside the form is a bare wall, and every character you type is
 * one stroke of paint on it.
 *
 * Lowercase, capitals, numbers, and symbols each have their own color. Anything
 * a guesser tries first (your own name, a year, "password", "1234", "aaaa")
 * leaves only a chalk outline, because it adds nothing. A strong password covers
 * the wall from end to end.
 *
 * Frame: a 520px form column and the wall. The form asks for two things, catches
 * a misspelled mail domain, can write a password for you, and says in one line
 * how long the current one would take to guess.
 *
 * Responsive contract:
 * - >960px: form and wall side by side at full height.
 * - <=960px: the wall is a 210px band above the form.
 *
 * Fixture policy: fixed suggestions, no clocks, randomness, or network. The
 * guess time is a real estimate from what is typed (10 billion tries a second).
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {EyeIcon, EyeOffIcon} from 'lucide-react';

// ============= STRENGTH =============

const COMMON = [
  'password',
  'letmein',
  'welcome',
  'iloveyou',
  'qwerty',
  'admin',
  'dragon',
  'monkey',
  'sunshine',
  'basecoat',
];
const RUNS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'yaho.com': 'yahoo.com',
};
const IDEAS = ['copper-Lantern-42-orchard', 'Velvet!ladder9-teapot', 'marble7+Sunday+kazoo'];

type Ink = 'lower' | 'upper' | 'digit' | 'symbol';
interface Stroke {
  char: string;
  ink: Ink;
  counts: boolean;
}

function inkOf(char: string): Ink {
  if (/[a-z]/.test(char)) return 'lower';
  if (/[A-Z]/.test(char)) return 'upper';
  if (/\\d/.test(char)) return 'digit';
  return 'symbol';
}

function duration(seconds: number): string {
  const steps: [number, string][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [30, 'day'],
    [12, 'month'],
    [1000, 'year'],
  ];
  if (seconds < 1) return 'less than a second';
  let value = seconds;
  for (const [size, unit] of steps) {
    if (value < size) {
      const whole = Math.round(value);
      return \`\${whole} \${unit}\${whole === 1 ? '' : 's'}\`;
    }
    value /= size;
  }
  return value < 1000 ? \`\${Math.round(value)},000 years\` : 'millions of years';
}

function judge(password: string, email: string) {
  const low = password.toLowerCase();
  const counts = Array.from(password, () => true);
  let reason = '';
  const strike = (from: number, length: number, why: string) => {
    for (let i = from; i < from + length; i++) counts[i] = false;
    if (!reason) reason = why;
  };

  const mine = email
    .toLowerCase()
    .split('@')[0]
    .split(/[^a-z0-9]+/)
    .filter(part => part.length > 2);
  for (const part of mine) {
    const at = low.indexOf(part);
    if (at >= 0)
      strike(
        at,
        part.length,
        \`“\${password.slice(at, at + part.length)}” is in your email, so it doesn’t count.\`,
      );
  }
  for (const word of COMMON) {
    const at = low.indexOf(word);
    if (at >= 0)
      strike(
        at,
        word.length,
        \`“\${password.slice(at, at + word.length)}” is one of the first things people guess.\`,
      );
  }
  for (const year of password.matchAll(/(19|20)\\d\\d/g)) {
    strike(year.index, 4, \`“\${year[0]}” looks like a year, so it doesn’t count.\`);
  }
  for (const same of password.matchAll(/(.)\\1{2,}/g)) {
    strike(same.index + 1, same[0].length - 1, \`Repeating “\${same[1]}” doesn’t make it harder.\`);
  }
  for (let i = 0; i + 4 <= low.length; i++) {
    const piece = low.slice(i, i + 4);
    const back = [...piece].reverse().join('');
    if (RUNS.some(run => run.includes(piece) || run.includes(back))) {
      strike(i, 4, \`“\${password.slice(i, i + 4)}” is a run of keys, so it doesn’t count.\`);
    }
  }

  const strokes: Stroke[] = Array.from(password, (char, i) => ({char, ink: inkOf(char), counts: counts[i]}));
  const good = strokes.filter(stroke => stroke.counts);
  const sizes: Record<Ink, number> = {lower: 26, upper: 26, digit: 10, symbol: 32};
  const pool = [...new Set(good.map(stroke => stroke.ink))].reduce((sum, ink) => sum + sizes[ink], 0);
  // People don't type at random, so a character is worth about three quarters of its face value.
  const bits = good.length * Math.log2(Math.max(pool, 1)) * 0.75;
  const seconds = 2 ** (bits - 1) / 1e10;
  const YEAR = 31_104_000;
  const level = seconds < 86_400 ? 0 : seconds < YEAR ? 1 : seconds < YEAR * 100 ? 2 : 3;

  let advice = reason;
  if (!advice) {
    const missing = !good.some(stroke => stroke.ink === 'symbol')
      ? 'symbol'
      : !good.some(stroke => stroke.ink === 'digit')
        ? 'number'
        : '';
    if (level === 3) advice = 'That will hold.';
    else if (good.length < 10 || !missing)
      advice =
        level === 2 ? 'Good to go. One or two more makes it strong.' : 'Keep going. Length helps most.';
    else advice = \`Try a \${missing} somewhere in the middle.\`;
  }
  return {strokes, level, time: duration(seconds), advice};
}

const LEVELS = ['Weak', 'Fair', 'Good', 'Strong'];
const SLOTS = 20;
/** How far down the wall each stroke reaches, in percent. Hand-set so it looks hand-painted. */
const REACH = [74, 79, 71, 77, 73, 81, 75, 70, 78, 72, 80, 74, 77, 71, 79, 75, 72, 78, 73, 76];

// ============= STYLES =============

const HOVER = '@media (hover: hover)';
const STACK = '@media (max-width: 960px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#A9481F, #F2A077)',
  '--color-on-accent': 'light-dark(#FFFFFF, #3B1403)',
  '--color-text-accent': 'light-dark(#9A3F19, #F6B08C)',
  '--color-background-body': 'light-dark(#FFFFFF, #191513)',
  '--color-background-surface': 'light-dark(#FFFFFF, #241F1C)',
  '--color-text-primary': 'light-dark(#271B15, #F6EDE7)',
  '--color-text-secondary': 'light-dark(#6E5E55, #B9A89D)',
  '--color-neutral': 'light-dark(#F4EDE8, #2E2723)',
  '--bc-wall': 'light-dark(#EFE6DE, #342C28)',
  '--bc-chalk': 'light-dark(#A8978A, #85766C)',
  '--bc-wall-ink': 'light-dark(#6A574B, #CDBCB0)',
  '--bc-can': 'light-dark(#FFFFFF, #57493F)',
  '--bc-trim': 'light-dark(#DDCDBF, #4A403A)',
  '--bc-trim-edge': 'light-dark(#B99F8A, #2A2320)',
  '--bc-floor': 'light-dark(#C9AE96, #1F1A17)',
  '--bc-lower': 'light-dark(#D0693D, #CB6A41)',
  '--bc-upper': 'light-dark(#8C3A22, #96432A)',
  '--bc-digit': 'light-dark(#EDB04E, #DDA34A)',
  '--bc-symbol': 'light-dark(#2F7473, #3B8583)',
  '--bc-weak': 'light-dark(#B3303A, #FF9AA0)',
  '--bc-fair': 'light-dark(#8A5A00, #F2C063)',
  '--bc-good': 'light-dark(#2C6E63, #7FD0C2)',
  '--bc-metal': 'light-dark(#8D8580, #A79D96)',
  '--bc-grip': 'light-dark(#33281F, #15110F)',
} as CSSProperties;

const stroke = stylex.keyframes({
  from: {transform: 'scaleY(0)'},
  to: {transform: 'scaleY(1)'},
});
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(10px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  page: {
    display: 'grid',
    gridTemplateColumns: {default: '520px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateRows: {default: 'minmax(100dvh, auto)', [STACK]: '210px auto'},
    minHeight: '100dvh',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
  },

  // ---- form ----
  side: {
    order: {default: 0, [STACK]: 1},
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: {default: 'none', [STACK]: 480},
    marginInline: 'auto',
    paddingInline: {default: 64, [STACK]: 20},
    paddingBlockStart: {default: 28, [STACK]: 20},
    paddingBlockEnd: 32,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 19,
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  middle: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingBlockStart: {default: 24, [STACK]: 20},
  },
  title: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 40, [STACK]: 30},
    lineHeight: {default: '48px', [STACK]: '36px'},
    fontWeight: 700,
    letterSpacing: '-0.035em',
    textWrap: 'balance',
    outline: 'none',
  },
  line: {
    margin: 0,
    marginBlockStart: 10,
    fontSize: 17,
    lineHeight: '26px',
    color: 'var(--color-text-secondary)',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  fields: {display: 'grid', gap: 20, marginBlockStart: {default: 28, [STACK]: 20}},
  hint: {marginBlockStart: 8, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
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
  secret: {position: 'relative'},
  reveal: {position: 'absolute', insetInlineEnd: 6, insetBlockEnd: 6},
  verdict: {display: 'flex', alignItems: 'baseline', gap: 10, minHeight: 28, marginBlockStart: 12},
  level: {
    fontFamily: 'var(--font-family-heading)',
    fontSize: 21,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  weak: {color: 'var(--bc-weak)'},
  fair: {color: 'var(--bc-fair)'},
  good: {color: 'var(--bc-good)'},
  took: {fontSize: 15, lineHeight: '22px', fontVariantNumeric: 'tabular-nums'},
  advice: {
    minHeight: 44,
    marginBlockStart: 2,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  or: {
    textAlign: 'center',
    marginBlockStart: 18,
    marginBlockEnd: 12,
    fontSize: 15,
    lineHeight: '22px',
    color: 'var(--color-text-secondary)',
  },
  others: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10},
  done: {animationName: {default: rise, [REDUCED]: 'none'}, animationDuration: '420ms'},
  acts: {display: 'flex', gap: 10, marginBlockStart: 24},

  // ---- wall ----
  wall: {
    position: 'relative',
    order: {default: 1, [STACK]: 0},
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--bc-wall)',
  },
  plaster: {position: 'relative', flexGrow: 1},
  invite: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    placeItems: 'center',
    margin: 0,
    paddingInline: 24,
    textAlign: 'center',
    textWrap: 'balance',
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 34, [STACK]: 22},
    lineHeight: {default: '42px', [STACK]: '28px'},
    fontWeight: 700,
    letterSpacing: '-0.03em',
    color: 'var(--bc-wall-ink)',
  },
  stroke: {
    position: 'absolute',
    insetBlockStart: 0,
    boxSizing: 'border-box',
    transformOrigin: 'top',
    transitionProperty: 'height, background-color',
    transitionDuration: {default: '420ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
    animationName: {default: stroke, [REDUCED]: 'none'},
    animationDuration: '320ms',
    animationTimingFunction: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
  },
  wet: {
    // Faint vertical nap, the texture a roller leaves.
    backgroundImage:
      'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.1) 0 1px, transparent 1px 7px, rgba(30, 10, 0, 0.07) 7px 8px, transparent 8px 13px)',
  },
  edgeA: {
    clipPath:
      'polygon(0 0, 100% 0, 100% calc(100% - 9px), 82% calc(100% - 3px), 61% 100%, 40% calc(100% - 7px), 18% calc(100% - 2px), 0 calc(100% - 11px))',
  },
  edgeB: {
    clipPath:
      'polygon(0 0, 100% 0, 100% calc(100% - 3px), 78% calc(100% - 10px), 55% calc(100% - 4px), 31% 100%, 12% calc(100% - 8px), 0 calc(100% - 5px))',
  },
  edgeC: {
    clipPath:
      'polygon(0 0, 100% 0, 100% calc(100% - 12px), 88% calc(100% - 5px), 64% calc(100% - 9px), 44% 100%, 20% calc(100% - 4px), 0 100%)',
  },
  chalk: {
    borderWidth: 1.5,
    borderBlockStartWidth: 0,
    borderStyle: 'dashed',
    borderColor: 'var(--bc-chalk)',
    borderRadius: '0 0 6px 6px',
  },
  letter: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: {default: 24, [STACK]: 12},
    textAlign: 'center',
    fontFamily: 'var(--font-family-code)',
    fontSize: {default: 26, [STACK]: 14},
    lineHeight: {default: '34px', [STACK]: '20px'},
    fontWeight: 700,
    color: '#FFFFFF',
  },
  letterOnDigit: {color: '#3E2200'},
  letterChalk: {color: 'var(--bc-wall-ink)'},
  roller: {
    position: 'absolute',
    transitionProperty: 'left, top',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
  },
  trim: {
    position: 'relative',
    flexShrink: 0,
    height: {default: 56, [STACK]: 18},
    backgroundColor: 'var(--bc-trim)',
    borderBlockEndWidth: 4,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--bc-trim-edge)',
  },
  floor: {
    position: 'relative',
    flexShrink: 0,
    height: {default: 84, [STACK]: 0},
    backgroundColor: 'var(--bc-floor)',
  },
  can: {
    position: 'absolute',
    insetInlineEnd: 56,
    insetBlockEnd: 30,
    width: 128,
    height: 128,
    display: {default: 'block', [STACK]: 'none'},
  },
});

const FILL: Record<Ink, string> = {
  lower: 'var(--bc-lower)',
  upper: 'var(--bc-upper)',
  digit: 'var(--bc-digit)',
  symbol: 'var(--bc-symbol)',
};
const FIELD = {height: 46, fontSize: 16, borderRadius: 12} as CSSProperties;

// ============= DRAWINGS =============

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--color-accent)" />
      <path d="M7 7h18v7H7z" fill="var(--color-on-accent)" />
      <path d="M7 15.5h18V20H7z" fill="var(--color-on-accent)" opacity="0.65" />
      <path d="M7 21.5h11V25H7z" fill="var(--color-on-accent)" opacity="0.35" />
    </svg>
  );
}

function Can({color}: {color: string}) {
  return (
    <svg viewBox="0 0 128 128" aria-hidden="true" {...stylex.props(s.can)}>
      <ellipse cx="68" cy="120" rx="56" ry="7" fill="#2A1408" opacity="0.16" />
      <path d="M22 40C24 4 104 4 106 40" fill="none" stroke="var(--bc-metal)" strokeWidth="3.5" />
      <path d="M18 38h92v72c0 8-20 14-46 14s-46-6-46-14z" fill="var(--bc-can)" />
      <path d="M78 38h32v72c0 6-12 11-32 13z" fill="#2A1408" opacity="0.1" />
      <path d="M18 58h92v36H18z" fill={color} />
      <ellipse cx="64" cy="38" rx="46" ry="10" fill="var(--bc-metal)" />
      <ellipse cx="64" cy="38" rx="39" ry="7" fill={color} />
      <path d="M26 44c0 16 10 14 10 2 0 24 11 22 11 3z" fill={color} />
      <path d="M44 70h28v3.5H44zM44 77h40v3.5H44zM44 84h18v3.5H44z" fill="#fff" opacity="0.7" />
    </svg>
  );
}

function Provider({name}: {name: 'Google' | 'GitHub'}) {
  return name === 'Google' ? (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86z" />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2 0 1.9 1.2 1.9 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"
      />
    </svg>
  );
}

function Wall({strokes, isFull, isShown}: {strokes: Stroke[]; isFull: boolean; isShown: boolean}) {
  const slots = Math.max(SLOTS, strokes.length);
  const last = strokes.length - 1;
  const width = 100 / slots;
  const lastInk = strokes[last]?.ink ?? 'lower';
  return (
    <section aria-label="Your password as paint" {...stylex.props(s.wall)}>
      <div {...stylex.props(s.plaster)}>
        {strokes.length === 0 && (
          <p {...stylex.props(s.invite)}>Every character you type is a stroke of paint</p>
        )}
        {strokes.map((item, i) => {
          const reach = isFull ? 101 : REACH[i % REACH.length];
          // A finished wall has two full coats, so its strokes stretch to fill the width.
          const w = isFull ? 100 / strokes.length : width;
          const place = {
            left: \`\${i * w}%\`,
            width: item.counts || isFull ? \`calc(\${w}% + 1.5px)\` : \`calc(\${w}% - 4px)\`,
            height: \`\${reach}%\`,
            backgroundColor: item.counts || isFull ? FILL[item.ink] : 'transparent',
          };
          const isWet = item.counts || isFull;
          return (
            <div
              key={i}
              aria-hidden="true"
              style={place}
              {...stylex.props(
                s.stroke,
                isWet ? s.wet : s.chalk,
                isWet && !isFull && i % 3 === 0 && s.edgeA,
                isWet && !isFull && i % 3 === 1 && s.edgeB,
                isWet && !isFull && i % 3 === 2 && s.edgeC,
              )}>
              {isShown && (
                <span
                  {...stylex.props(
                    s.letter,
                    item.ink === 'digit' && s.letterOnDigit,
                    !isWet && s.letterChalk,
                  )}>
                  {item.char}
                </span>
              )}
            </div>
          );
        })}
        {last >= 0 && !isFull && (
          <svg
            viewBox="0 0 60 170"
            overflow="visible"
            aria-hidden="true"
            style={{
              left: \`\${last * width - width * 0.14}%\`,
              top: \`calc(\${REACH[last % REACH.length]}% - 14px)\`,
              width: \`\${width * 1.28}%\`,
            }}
            {...stylex.props(s.roller)}>
            <rect
              x="4"
              y="0"
              width="52"
              height="30"
              rx="7"
              fill={strokes[last].counts ? FILL[lastInk] : 'var(--bc-can)'}
            />
            <rect x="4" y="18" width="52" height="12" rx="6" fill="#2A1408" opacity="0.14" />
            <path
              d="M56 15h2.5v26H30v32"
              fill="none"
              stroke="var(--bc-metal)"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M23 70h14l2 74a9 9 0 0 1-18 0z" fill="var(--bc-grip)" />
          </svg>
        )}
      </div>
      <div {...stylex.props(s.trim)} />
      <div {...stylex.props(s.floor)}>
        <Can color={FILL[lastInk]} />
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function PasswordSignupStrength() {
  const [email, setEmail] = useState('maya@gmial.com');
  const [password, setPassword] = useState('maya!Kettle7Blue.');
  const [isShown, setIsShown] = useState(false);
  const [idea, setIdea] = useState(0);
  const [isTried, setIsTried] = useState(false);
  const [state, setState] = useState<'form' | 'sending' | 'done'>('form');
  const [via, setVia] = useState<'Google' | 'GitHub' | null>(null);
  const [isResent, setIsResent] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const {strokes, level, time, advice} = judge(password, email);
  const [name, domain = ''] = email.trim().split('@');
  const fix = TYPOS[domain.toLowerCase()];
  const isEmailGood = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email.trim());
  const isDone = state === 'done';

  useEffect(() => {
    if (state !== 'sending') return;
    const id = window.setTimeout(() => setState('done'), 900);
    return () => window.clearTimeout(id);
  }, [state]);
  useEffect(() => {
    if (isDone) titleRef.current?.focus();
  }, [isDone]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsTried(true);
    if (!isEmailGood || level < 2) return;
    setVia(null);
    setState('sending');
  };
  const restart = () => {
    setState('form');
    setVia(null);
    setIsTried(false);
    setIsResent(false);
    setEmail('');
    setPassword('');
  };

  return (
    <div style={brandVars} {...stylex.props(s.page)}>
      <div {...stylex.props(s.side)}>
        <div {...stylex.props(s.brand)}>
          <Logo />
          Basecoat
        </div>

        <main {...stylex.props(s.middle)}>
          {isDone ? (
            <div {...stylex.props(s.done)}>
              <h1 ref={titleRef} tabIndex={-1} {...stylex.props(s.title)}>
                {via ? 'You’re in' : 'One last thing'}
              </h1>
              <p {...stylex.props(s.line)}>
                {via ? (
                  <>Your {via} account is connected. There is no password to remember.</>
                ) : (
                  <>
                    Open the link we sent to <span {...stylex.props(s.strong)}>{email.trim()}</span> and your
                    colors will be waiting.
                  </>
                )}
              </p>
              <div {...stylex.props(s.acts)}>
                {!via && (
                  <Button
                    label={isResent ? 'Sent again' : 'Send it again'}
                    size="lg"
                    variant="primary"
                    isDisabled={isResent}
                    onClick={() => setIsResent(true)}
                  />
                )}
                <Button label="Start over" size="lg" variant="secondary" onClick={restart} />
              </div>
            </div>
          ) : (
            <>
              <h1 {...stylex.props(s.title)}>Make your account</h1>
              <form noValidate onSubmit={submit} {...stylex.props(s.fields)}>
                <div>
                  <TextInput
                    label="Email"
                    type="email"
                    width="100%"
                    size="lg"
                    controlStyle={FIELD}
                    autoComplete="email"
                    value={email}
                    onChange={setEmail}
                    status={
                      isTried && !isEmailGood
                        ? {type: 'error', message: 'Enter an email like maya@gmail.com'}
                        : undefined
                    }
                  />
                  {fix && (
                    <div {...stylex.props(s.hint)}>
                      Did you mean{' '}
                      <button
                        type="button"
                        onClick={() => setEmail(\`\${name}@\${fix}\`)}
                        {...stylex.props(s.link)}>
                        {name}@{fix}
                      </button>
                      ?
                    </div>
                  )}
                </div>
                <div>
                  <div {...stylex.props(s.secret)}>
                    <TextInput
                      label="Password"
                      type={isShown ? 'text' : 'password'}
                      width="100%"
                      size="lg"
                      controlStyle={{...FIELD, paddingInlineEnd: 48}}
                      autoComplete="new-password"
                      aria-describedby="bc-verdict"
                      value={password}
                      onChange={setPassword}
                    />
                    <span {...stylex.props(s.reveal)}>
                      <IconButton
                        label={isShown ? 'Hide password' : 'Show password'}
                        variant="ghost"
                        icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" />}
                        onClick={() => setIsShown(was => !was)}
                      />
                    </span>
                  </div>
                  <div id="bc-verdict" role="status">
                    <div {...stylex.props(s.verdict)}>
                      {password ? (
                        <>
                          <span
                            {...stylex.props(
                              s.level,
                              level === 0 && s.weak,
                              level === 1 && s.fair,
                              level > 1 && s.good,
                            )}>
                            {LEVELS[level]}
                          </span>
                          <span {...stylex.props(s.took)}>{time} to guess</span>
                        </>
                      ) : (
                        <span {...stylex.props(s.took, isTried && s.weak)}>
                          {isTried ? 'You need a password' : 'Longer beats complicated.'}
                        </span>
                      )}
                    </div>
                    <div {...stylex.props(s.advice)}>
                      {password && (
                        <>
                          {isTried && level < 2 ? 'It needs to reach Good. ' : ''}
                          {advice}{' '}
                        </>
                      )}
                      {level < 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPassword(IDEAS[idea % IDEAS.length]);
                            setIdea(idea + 1);
                            setIsShown(true);
                          }}
                          {...stylex.props(s.link)}>
                          Write one for me
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  type="submit"
                  label="Create account"
                  size="lg"
                  variant="primary"
                  width="100%"
                  isLoading={state === 'sending'}
                  style={{height: 48, borderRadius: 14}}
                />
              </form>
              <div {...stylex.props(s.or)}>or sign up with</div>
              <div {...stylex.props(s.others)}>
                {(['Google', 'GitHub'] as const).map(provider => (
                  <Button
                    key={provider}
                    label={provider}
                    size="lg"
                    variant="secondary"
                    width="100%"
                    icon={<Provider name={provider} />}
                    onClick={() => {
                      setVia(provider);
                      setState('done');
                    }}
                    style={{height: 44, borderRadius: 14}}
                  />
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      <Wall
        strokes={isDone && strokes.length < 8 ? judge(IDEAS[0], '').strokes : strokes}
        isFull={isDone || (password !== '' && level === 3)}
        isShown={isShown && !isDone}
      />
    </div>
  );
}
`;export{e as default};