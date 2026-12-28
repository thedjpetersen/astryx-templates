var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Team Password Vault: a company's logins, with one place that says which
 * passwords to change and changes them.
 *
 * Frame: a dark green rail at 224px, the list of logins at 340px, and the login
 * itself. Security takes the place of the list and the login.
 *
 * Problems are worked out from the passwords, not written down: a password is
 * reused when two logins have the same one, and easy to guess when it is short
 * or plain. Saving a new one clears its problem, raises the score, and adds a
 * line to the login's history.
 *
 * Responsive contract:
 * - >=1100px: rail, list, login.
 * - 760 to 1099px: the rail narrows to 188px and the list to 280px.
 * - <760px: one pane at a time, with a bar at the bottom.
 *
 * Color: Keyline green. The rail is dark in both schemes. In a password,
 * numbers are blue and symbols are orange so they are easy to read out loud.
 *
 * Fixture policy: made-up logins as of July 14, 2026. New passwords and one-time
 * codes come from a fixed number sequence so every run matches. A real vault
 * must use crypto.getRandomValues and RFC 6238.
 */

import {useEffect, useRef, useState, type CSSProperties, type FormEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LockIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type VaultId = 'Engineering' | 'Operations' | 'Personal';
type Place = 'all' | VaultId | 'security';
type Problem = 'breach' | 'reused' | 'weak';

interface Login {
  id: string;
  name: string;
  vault: VaultId;
  user: string;
  site: string;
  password: string;
  isBreached?: boolean;
  /** Starting number for the one-time code, when the login has one. */
  code?: number;
  used: string;
  history: string[];
  color: string;
  glyph: string;
}

const START: Login[] = [
  {
    id: 'cloudbase', name: 'Cloudbase', vault: 'Engineering', user: 'infra@keyline.example', site: 'console.cloudbase.example',
    password: 'vR7#kPz2wq!Tn9LmXe4b', code: 48211, used: 'Today, 1:52 PM',
    history: ['Ines Aguilar opened it today', 'Tomas Reuter changed the password on May 6'],
    color: '#2F6BE4', glyph: 'M9 27a6 6 0 0 1 1-12 9 9 0 0 1 17-1 6.5 6.5 0 0 1 1 13Z',
  },
  {
    id: 'gitforge', name: 'Gitforge', vault: 'Engineering', user: 'keyline-bot', site: 'gitforge.example',
    password: 'mossy-Harbor-41-violin-kept', code: 90377, used: 'Today, 11:20 AM',
    history: ['Dev Banerjee opened it today', 'Ines Aguilar changed the password on March 18'],
    color: '#2B2F36', glyph: 'M12 10v16M12 14c0 6 12 2 12 9M12 7a3 3 0 1 0 0 .1M24 23a3 3 0 1 0 0 .1M12 26a3 3 0 1 0 0 .1',
  },
  {
    id: 'pagelight', name: 'Pagelight Alerts', vault: 'Engineering', user: 'oncall@keyline.example', site: 'app.pagelight.example',
    password: 'Zc8!mQ4rTy@61vNpKs', code: 16642, used: 'Yesterday',
    history: ['Tomas Reuter opened it yesterday'],
    color: '#E2553D', glyph: 'M10 24h16l-2-4v-5a6 6 0 0 0-12 0v5ZM16 27h4',
  },
  {
    id: 'stagehand', name: 'Stagehand Deploys', vault: 'Engineering', user: 'deploy@keyline.example', site: 'stagehand.example',
    password: 'copper-Lantern-77-drift-Oak', used: 'July 9',
    history: ['Dev Banerjee opened it on July 9'],
    color: '#7A4FD6', glyph: 'M18 8 28 14v9l-10 6-10-6v-9ZM8 14l10 6 10-6M18 20v9',
  },
  {
    id: 'ledger', name: 'Ledgerly Banking', vault: 'Operations', user: 'finance@keyline.example', site: 'secure.ledgerly.example',
    password: 'Hq2$wB9xLt!5RdJmVu7c', code: 73108, used: 'July 13',
    history: ['Priya Raman opened it on July 13', 'Priya Raman changed the password on June 2'],
    color: '#0E7C66', glyph: 'M8 15 18 8l10 7ZM10 17v8M15.5 17v8M20.5 17v8M26 17v8M8 28h20',
  },
  {
    id: 'northfare', name: 'Northfare Travel', vault: 'Operations', user: 'travel@keyline.example', site: 'northfare.example',
    password: 'Keyline-Trips-2024', used: 'July 6',
    history: ['Priya Raman opened it on July 6'],
    color: '#1693B8', glyph: 'M7 20l4 1 5-5-8-6 2.5-1 10 4 5-4c2-1 3 0 2 2l-4 5 3 10-2 1-6-8-5 4v4l-2 1Z',
  },
  {
    id: 'nameplate', name: 'Nameplate Domains', vault: 'Operations', user: 'admin@keyline.example', site: 'nameplate.example',
    password: 'Keyline-Trips-2024', used: 'June 28',
    history: ['Tomas Reuter opened it on June 28'],
    color: '#C98212', glyph: 'M18 8a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8 18h20M18 8c-6 6-6 14 0 20M18 8c6 6 6 14 0 20',
  },
  {
    id: 'wifi', name: 'Office Wi-Fi', vault: 'Operations', user: 'Keyline Guest', site: '4th floor, all rooms',
    password: 'keyline2023', used: 'July 10',
    history: ['Everyone in Operations can see this'],
    color: '#4B5A67', glyph: 'M8 15c6-6 14-6 20 0M11.5 19.5c4-4 9-4 13 0M15 24c2-2 4-2 6 0M18 27.5v.1',
  },
  {
    id: 'paystream', name: 'Paystream Payroll', vault: 'Operations', user: 'people@keyline.example', site: 'paystream.example',
    password: 'Tk6&nYw3!bGf8QsZpA1h', code: 55920, used: 'June 30',
    history: ['Priya Raman opened it on June 30'],
    color: '#B23A74', glyph: 'M8 12h20v13H8ZM18 15.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM11.5 18.5v.1M24.5 18.5v.1',
  },
  {
    id: 'mailroom', name: 'Mailroom', vault: 'Personal', user: 'ines.aguilar@keyline.example', site: 'mailroom.example',
    password: 'velvet-Comet-19-paper-Tide', code: 31265, used: 'Today, 8:41 AM',
    history: ['You opened it today'],
    color: '#D9483B', glyph: 'M8 12h20v13H8ZM8 13l10 7 10-7',
  },
  {
    id: 'orbit', name: 'Orbit Social', vault: 'Personal', user: 'ines_a', site: 'orbit.example',
    password: 'Marigold-88-lamp-Rust', isBreached: true, used: 'July 11',
    history: ['You opened it on July 11'],
    color: '#5146C8', glyph: 'M18 14a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM8 22c-3 5 5 5 13 0s9-12 7-12-9 1-14 5',
  },
  {
    id: 'tunebox', name: 'Tunebox', vault: 'Personal', user: 'ines.aguilar', site: 'tunebox.example',
    password: 'summertime', used: 'July 12',
    history: ['You opened it on July 12'],
    color: '#1E9E63', glyph: 'M14 25V11l11-2v14M14 25a3 3 0 1 1-.1-1.5M25 23a3 3 0 1 1-.1-1.5',
  },
];

const VAULTS: {id: VaultId; people: string[]; color: string}[] = [
  {id: 'Engineering', people: ['Ines Aguilar', 'Tomas Reuter', 'Dev Banerjee', 'Mei Tanaka'], color: '#6FA0FF'},
  {id: 'Operations', people: ['Ines Aguilar', 'Priya Raman', 'Tomas Reuter'], color: '#F2B84B'},
  {id: 'Personal', people: ['Ines Aguilar'], color: '#F08CB4'},
];

const PROBLEMS: Record<Problem, {title: string; why: string; cost: number}> = {
  breach: {title: 'Found in a breach', why: 'This password was in a list stolen from another site.', cost: 14},
  reused: {title: 'Used more than once', why: 'If one site leaks it, the other is open too.', cost: 7},
  weak: {title: 'Easy to guess', why: 'It is short, or made of one plain word.', cost: 8},
};
const PROBLEM_IDS: Problem[] = ['breach', 'reused', 'weak'];

const WORDS = [
  'amber', 'basil', 'cedar', 'delta', 'ember', 'fable', 'grove', 'hazel', 'inlet', 'jolly', 'kayak', 'lemon',
  'maple', 'nylon', 'olive', 'pebble', 'quartz', 'river', 'saddle', 'tulip', 'umber', 'velvet', 'willow', 'yonder',
];
const LETTERS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '!#$%&*?@';

/** The next number in a fixed sequence. */
function step(seed: number): number {
  return (Math.imul(seed ^ (seed >>> 15), 2246822519) + 1013904223) >>> 0;
}

interface Recipe {
  isWords: boolean;
  length: number;
  hasDigits: boolean;
  hasSymbols: boolean;
}

function makePassword(recipe: Recipe, turn: number): string {
  let seed = step(turn * 7919 + 17);
  const pick = (from: string | string[]) => {
    seed = step(seed);
    return from[(seed >>> 8) % from.length];
  };
  if (recipe.isWords) {
    const words = Array.from({length: Math.max(3, Math.round(recipe.length / 6))}, () => pick(WORDS));
    const parts = words.map((word, index) => (index === 1 ? word[0].toUpperCase() + word.slice(1) : word));
    if (recipe.hasDigits) parts.splice(2, 0, pick(DIGITS) + pick(DIGITS));
    return parts.join(recipe.hasSymbols ? pick('*&@') : '-');
  }
  const kinds = [LETTERS, ...(recipe.hasDigits ? [DIGITS] : []), ...(recipe.hasSymbols ? [SYMBOLS] : [])];
  // Letters come up twice as often, and every chosen kind appears early.
  return Array.from({length: recipe.length}, (_, index) =>
    pick(index % 5 < kinds.length ? kinds[index % 5] : LETTERS),
  ).join('');
}

/** Rough bits of guessing work, by length and how many kinds of character. */
function strengthOf(password: string): number {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\\d/.test(password)) pool += 10;
  if (/[^a-zA-Z\\d]/.test(password)) pool += 20;
  return pool === 0 ? 0 : Math.round(password.length * Math.log2(pool));
}

function strengthName(password: string): string {
  const bits = strengthOf(password);
  if (bits < 60) return 'Easy to guess';
  return bits < 95 ? 'Good' : 'Very strong';
}

function problemOf(login: Login, all: Login[]): Problem | null {
  if (login.isBreached) return 'breach';
  if (all.some(other => other.id !== login.id && other.password === login.password)) return 'reused';
  return strengthOf(login.password) < 60 ? 'weak' : null;
}

function codeFor(start: number, turn: number): string {
  return String(step(start + turn * 613) % 1000000).padStart(6, '0');
}

// ============= STYLES =============

const NARROW = '@media (max-width: 1099px)';
const PHONE = '@media (max-width: 759px)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#14663F, #6CD69D)',
  '--color-text-accent': 'light-dark(#125C39, #82DEAD)',
  '--color-icon-accent': 'light-dark(#125C39, #82DEAD)',
  '--color-on-accent': 'light-dark(#FFFFFF, #06281A)',
  '--color-accent-muted': 'light-dark(#E1F1E7, #183528)',
  '--color-background-body': 'light-dark(#F3F5F1, #101512)',
  '--color-background-surface': 'light-dark(#FFFFFF, #19201C)',
  '--color-background-popover': 'light-dark(#FFFFFF, #1F2722)',
  '--color-text-primary': 'light-dark(#15201A, #EAF0EC)',
  '--color-text-secondary': 'light-dark(#55625A, #A6B3AB)',
  '--color-border': 'light-dark(#E0E6E1, #2C3630)',
  '--color-border-emphasized': 'light-dark(#BCC8C0, #4A5750)',
  '--color-neutral': 'light-dark(rgba(20, 60, 38, 0.08), rgba(214, 240, 224, 0.12))',
  '--kl-digit': 'light-dark(#1F5FC4, #8DB8FF)',
  '--kl-symbol': 'light-dark(#B04A0C, #FFB07A)',
  '--kl-bad': 'light-dark(#A8321F, #FFA491)',
  '--kl-bad-soft': 'light-dark(#FCE9E4, #40221B)',
  '--kl-bad-line': 'light-dark(#D9543C, #F08468)',
} as CSSProperties;

const s = stylex.create({
  root: {
    display: 'grid',
    gridTemplateColumns: {
      default: '224px 340px minmax(0, 1fr)',
      [NARROW]: '188px 280px minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
    height: '100dvh',
    boxSizing: 'border-box',
    paddingBlockEnd: {default: 0, [PHONE]: 68},
    backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    overflow: 'hidden',
  },

  // ---- rail ----
  rail: {
    display: {default: 'flex', [PHONE]: 'none'},
    flexDirection: 'column',
    gap: 2,
    minHeight: 0,
    paddingInline: 12,
    paddingBlock: 18,
    backgroundColor: '#0D2B1E',
    color: '#DCEBE2',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingInline: 10,
    marginBlockEnd: 22,
    fontSize: 18,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.015em',
    color: '#FFFFFF',
  },
  place: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    width: '100%',
    minHeight: 40,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 11,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.07)'},
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 550,
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #6CD69D'},
  },
  placeOn: {
    backgroundColor: {default: 'rgba(255, 255, 255, 0.14)', ':hover': 'rgba(255, 255, 255, 0.14)'},
    color: '#FFFFFF',
  },
  count: {marginInlineStart: 'auto', fontSize: 14, color: '#A9C6B6', fontVariantNumeric: 'tabular-nums'},
  countBad: {
    minWidth: 22,
    paddingInline: 6,
    boxSizing: 'border-box',
    borderRadius: 999,
    backgroundColor: '#F08468',
    color: '#331008',
    lineHeight: '22px',
    fontWeight: 700,
    textAlign: 'center',
  },
  swatch: {width: 16, display: 'grid', placeItems: 'center'},
  swatchDot: (color: string) => ({width: 11, height: 11, borderRadius: 4, backgroundColor: color}),
  gap: {height: 18},
  bottom: {marginBlockStart: 'auto'},

  bar: {
    display: {default: 'none', [PHONE]: 'grid'},
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    position: 'fixed',
    insetBlockEnd: 0,
    insetInline: 0,
    height: 68,
    zIndex: 2,
    backgroundColor: '#0D2B1E',
  },
  barItem: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: '#A9C6B6',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #6CD69D'},
    outlineOffset: -4,
  },
  barItemOn: {color: '#FFFFFF'},
  barCount: {position: 'absolute', insetBlockStart: 8, insetInlineStart: 'calc(50% + 7px)', fontSize: 12, lineHeight: '19px', minWidth: 19},

  // ---- list ----
  list: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    minWidth: 0,
    backgroundColor: 'var(--color-background-body)',
    borderInlineEndWidth: {default: 1, [PHONE]: 0},
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: 'var(--color-border)',
  },
  onPhoneHidden: {display: {default: 'flex', [PHONE]: 'none'}},
  listHead: {display: 'flex', flexDirection: 'column', gap: 12, padding: 18, paddingBlockEnd: 12},
  headRow: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 36},
  h2: {margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.02em'},
  onlyPhone: {display: {default: 'none', [PHONE]: 'block'}},
  rows: {
    margin: 0,
    padding: 0,
    paddingInline: 10,
    paddingBlockEnd: 16,
    listStyleType: 'none',
    overflowY: 'auto',
    flexGrow: 1,
    minHeight: 0,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 12,
    width: '100%',
    minHeight: 60,
    paddingInline: 8,
    borderWidth: 0,
    borderRadius: 15,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  rowOn: {
    backgroundColor: {
      default: 'var(--color-background-surface)',
      ':hover': 'var(--color-background-surface)',
    },
    boxShadow: '0 1px 3px var(--color-shadow)',
  },
  strong: {
    display: 'block',
    fontSize: 15,
    lineHeight: '21px',
    fontWeight: 650,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  sub: {
    display: 'block',
    fontSize: 14,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  bad: {color: 'var(--kl-bad)'},
  badDot: {width: 9, height: 9, marginInlineEnd: 6, borderRadius: '50%', backgroundColor: 'var(--kl-bad-line)'},
  logo: {display: 'block', borderRadius: '28%'},

  // ---- login ----
  main: {minHeight: 0, minWidth: 0, overflowY: 'auto'},
  mainPhoneHidden: {display: {default: 'block', [PHONE]: 'none'}},
  mainWide: {gridColumn: {default: 'span 2', [PHONE]: 'auto'}},
  inner: {
    maxWidth: 620,
    marginInline: 'auto',
    paddingInline: {default: 36, [NARROW]: 24, [PHONE]: 18},
    paddingBlock: {default: '36px 48px', [PHONE]: '14px 32px'},
  },
  innerWide: {maxWidth: 760},
  back: {display: {default: 'none', [PHONE]: 'block'}, marginInlineStart: -10, marginBlockEnd: 6},
  touch: {width: 40, height: 40, borderRadius: 999},
  title: {display: 'flex', alignItems: 'center', gap: 18},
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 30, [PHONE]: 25},
    lineHeight: {default: '37px', [PHONE]: '31px'},
    fontWeight: 720,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  lead: {fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},
  warn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    marginBlockStart: 22,
    paddingBlock: 14,
    paddingInline: 18,
    borderRadius: 18,
    backgroundColor: 'var(--kl-bad-soft)',
  },
  warnText: {flexGrow: 1, flexBasis: 220, fontSize: 14, lineHeight: '20px'},
  fields: {
    marginBlockStart: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
  },
  field: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 72,
    paddingInlineStart: 18,
    paddingInlineEnd: 12,
    borderBlockStartWidth: {default: 1, ':first-child': 0},
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  fieldText: {flexGrow: 1, minWidth: 0},
  label: {display: 'block', fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  value: {display: 'block', fontSize: 16, lineHeight: '24px', fontWeight: 550, overflowWrap: 'anywhere'},
  secret: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 16,
    lineHeight: '24px',
    fontWeight: 500,
    overflowWrap: 'anywhere',
  },
  hidden: {letterSpacing: '0.12em'},
  digit: {color: 'var(--kl-digit)'},
  symbol: {color: 'var(--kl-symbol)'},
  code: {
    display: 'block',
    fontSize: 30,
    lineHeight: '38px',
    fontWeight: 650,
    letterSpacing: '0.01em',
    fontVariantNumeric: 'tabular-nums',
  },
  ring: {display: 'block', width: 42, height: 42, flexShrink: 0},
  ringText: {
    fontSize: 14,
    fontWeight: 700,
    textAnchor: 'middle',
    fill: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  arc: {transitionProperty: 'stroke-dashoffset', transitionDuration: '1s', transitionTimingFunction: 'linear'},
  section: {marginBlockStart: 30},
  h3: {margin: 0, marginBlockEnd: 10, fontSize: 16, lineHeight: '24px', fontWeight: 700},
  people: {display: 'flex', flexWrap: 'wrap', gap: '10px 20px'},
  person: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 15, lineHeight: '22px'},
  history: {margin: 0, padding: 0, listStyleType: 'none', fontSize: 15, lineHeight: '30px', color: 'var(--color-text-secondary)'},

  // ---- security ----
  score: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: {default: 32, [PHONE]: 18},
  },
  gauge: {width: {default: 148, [PHONE]: 104}, height: {default: 148, [PHONE]: 104}, flexShrink: 0},
  gaugeText: {
    fontSize: 46,
    fontWeight: 740,
    letterSpacing: '-0.04em',
    textAnchor: 'middle',
    fill: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  gaugeSmall: {fontSize: 14, textAnchor: 'middle', fill: 'var(--color-text-secondary)'},
  gaugeArc: {transitionProperty: 'stroke-dashoffset', transitionDuration: '700ms', transitionTimingFunction: 'ease-out'},
  scoreText: {flexGrow: 1, flexBasis: 200},
  fix: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    minHeight: 64,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  plain: {margin: 0, padding: 0, listStyleType: 'none'},
  why: {margin: 0, marginBlockStart: -8, marginBlockEnd: 12, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  // ---- new password ----
  form: {display: 'flex', flexDirection: 'column', gap: 18, color: 'var(--color-text-primary)'},
  made: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 112,
    paddingInline: 18,
    paddingBlock: 14,
    borderRadius: 18,
    backgroundColor: 'var(--color-background-body)',
    fontFamily: 'var(--font-family-code)',
    fontSize: 21,
    lineHeight: '31px',
    textAlign: 'center',
    overflowWrap: 'anywhere',
  },
  meter: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 15, fontWeight: 600},
  options: {display: 'flex', flexDirection: 'column', gap: 14},
  end: {display: 'flex', justifyContent: 'flex-end', gap: 8},

  // ---- locked ----
  locked: {
    minHeight: '100dvh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#0D2B1E',
    color: '#FFFFFF',
    fontFamily: 'var(--font-family-body)',
    textAlign: 'center',
  },
  lockedTitle: {margin: 0, marginBlockStart: 14, fontSize: 32, lineHeight: '40px', fontWeight: 720, letterSpacing: '-0.025em', color: '#FFFFFF'},
  lockedText: {margin: 0, fontSize: 16, lineHeight: '24px', color: '#BFD6CA'},
  unlock: {
    minHeight: 50,
    marginBlockStart: 18,
    paddingInline: 30,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: {default: '#FFFFFF', ':hover': '#E1F1E7'},
    color: '#0D2B1E',
    fontFamily: 'inherit',
    fontSize: 17,
    fontWeight: 700,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '3px solid #6CD69D'},
    outlineOffset: 3,
  },
});

// ============= PIECES =============

function BrandMark({size}: {size: number}) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#6CD69D" />
      <circle cx="16" cy="13" r="5" fill="#0D2B1E" />
      <path d="M14 15h4l1.5 9h-7Z" fill="#0D2B1E" />
    </svg>
  );
}

function Logo({login, size}: {login: Login; size: number}) {
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} {...stylex.props(s.logo)} aria-hidden="true">
      <rect width="36" height="36" fill={login.color} />
      <path
        d={login.glyph}
        transform="translate(18 18) scale(0.88) translate(-18 -18)"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A password with its numbers and symbols picked out. */
function Colored({text}: {text: string}) {
  return (
    <>
      {[...text].map((letter, index) => {
        const isDigit = /\\d/.test(letter);
        const isSymbol = /[^a-zA-Z\\d]/.test(letter);
        return (
          <span key={\`\${index} \${letter}\`} {...stylex.props(isDigit && s.digit, isSymbol && s.symbol)}>
            {letter}
          </span>
        );
      })}
    </>
  );
}

function CodeRing({left}: {left: number}) {
  const around = 2 * Math.PI * 18;
  const color = left <= 5 ? 'var(--kl-bad-line)' : 'var(--color-accent)';
  return (
    <svg viewBox="0 0 42 42" {...stylex.props(s.ring)} role="img" aria-label={\`New code in \${left} seconds\`}>
      <circle cx="21" cy="21" r="18" fill="none" stroke="var(--color-neutral)" strokeWidth="4" />
      <circle
        key={left > 28 ? 'new' : 'old'}
        cx="21"
        cy="21"
        r="18"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={around}
        strokeDashoffset={around * (1 - left / 30)}
        transform="rotate(-90 21 21)"
        {...stylex.props(s.arc)}
      />
      <text x="21" y="26" {...stylex.props(s.ringText)}>
        {left}
      </text>
    </svg>
  );
}

function ScoreGauge({score}: {score: number}) {
  const around = 2 * Math.PI * 62;
  return (
    <svg viewBox="0 0 148 148" role="img" aria-label={\`Score \${score} of 100\`} {...stylex.props(s.gauge)}>
      <circle cx="74" cy="74" r="62" fill="none" stroke="var(--color-neutral)" strokeWidth="13" />
      <circle
        cx="74"
        cy="74"
        r="62"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="13"
        strokeLinecap="round"
        strokeDasharray={around}
        strokeDashoffset={around * (1 - score / 100)}
        transform="rotate(-90 74 74)"
        {...stylex.props(s.gaugeArc)}
      />
      <text x="74" y="86" {...stylex.props(s.gaugeText)}>
        {score}
      </text>
      <text x="74" y="106" {...stylex.props(s.gaugeSmall)}>
        of 100
      </text>
    </svg>
  );
}

interface MakerProps {
  login: Login | null;
  /** Where in the number sequence to start, so no two saves match. */
  start: number;
  onCancel: () => void;
  onSave: (password: string, name: string, user: string) => void;
}

/** Makes a password for a login, or for a new one when \`login\` is null. */
function PasswordMaker({login, start, onCancel, onSave}: MakerProps) {
  const [recipe, setRecipe] = useState<Recipe>({isWords: false, length: 20, hasDigits: true, hasSymbols: true});
  const [turn, setTurn] = useState(start);
  const [name, setName] = useState('');
  const [user, setUser] = useState('');
  const [isTried, setIsTried] = useState(false);
  const password = makePassword(recipe, turn);

  const save = (event: FormEvent) => {
    event.preventDefault();
    setIsTried(true);
    if (!login && (!name.trim() || !user.trim())) return;
    onSave(password, name.trim(), user.trim());
  };

  return (
    <form noValidate onSubmit={save} {...stylex.props(s.form)}>
      <h2 {...stylex.props(s.h2)}>{login ? \`New password for \${login.name}\` : 'New login'}</h2>
      {!login && (
        <>
          <TextInput
            label="Name"
            placeholder="Such as Figment"
            value={name}
            onChange={setName}
            status={isTried && !name.trim() ? {type: 'error', message: 'Give it a name.'} : undefined}
          />
          <TextInput
            label="Username"
            placeholder="you@keyline.example"
            value={user}
            onChange={setUser}
            status={isTried && !user.trim() ? {type: 'error', message: 'Add the username.'} : undefined}
          />
        </>
      )}
      <div aria-live="polite" {...stylex.props(s.made)}>
        <span>
          <Colored text={password} />
        </span>
      </div>
      <div {...stylex.props(s.meter)}>
        {strengthName(password)}
        <Button
          label="Make another"
          variant="secondary"
          icon={<Icon icon={RefreshCwIcon} size="sm" color="inherit" />}
          onClick={() => setTurn(turn + 1)}
        />
      </div>
      <div {...stylex.props(s.options)}>
        <Slider
          label="Length"
          min={12}
          max={40}
          value={recipe.length}
          valueDisplay="text"
          onChange={(length: number) => setRecipe({...recipe, length})}
        />
        <Switch
          label="Easy to say out loud"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={recipe.isWords}
          onChange={isWords => setRecipe({...recipe, isWords})}
        />
        <Switch
          label="Numbers"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={recipe.hasDigits}
          onChange={hasDigits => setRecipe({...recipe, hasDigits})}
        />
        <Switch
          label="Symbols"
          labelPosition="start"
          labelSpacing="spread"
          width="100%"
          value={recipe.hasSymbols}
          onChange={hasSymbols => setRecipe({...recipe, hasSymbols})}
        />
      </div>
      <div {...stylex.props(s.end)}>
        <Button label="Cancel" variant="ghost" onClick={onCancel} />
        <Button label={login ? 'Save password' : 'Add login'} variant="primary" type="submit" />
      </div>
    </form>
  );
}

// ============= PAGE =============

type Making = {for: string | null} | null;

export default function TeamPasswordVault() {
  const [logins, setLogins] = useState(START);
  const [place, setPlace] = useState<Place>('all');
  const [loginId, setLoginId] = useState('cloudbase');
  const [isDetail, setIsDetail] = useState(false);
  const [query, setQuery] = useState('');
  const [shownId, setShownId] = useState('');
  const [copied, setCopied] = useState('');
  const [making, setMaking] = useState<Making>(null);
  const [isLocked, setIsLocked] = useState(false);
  // Codes started 11 seconds ago when the page opens.
  const [seconds, setSeconds] = useState(11);
  const copyTimer = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(copyTimer.current);
    };
  }, []);

  const problems = logins
    .map(login => ({login, problem: problemOf(login, logins)}))
    .filter((entry): entry is {login: Login; problem: Problem} => entry.problem !== null);
  const score = Math.max(0, 100 - problems.reduce((sum, entry) => sum + PROBLEMS[entry.problem].cost, 0));

  const words = query.trim().toLowerCase();
  const shown = logins.filter(
    login =>
      (place === 'all' || login.vault === place) &&
      \`\${login.name} \${login.user} \${login.site}\`.toLowerCase().includes(words),
  );
  const login = logins.find(item => item.id === loginId) ?? logins[0];
  const problem = problemOf(login, logins);
  const twin = logins.find(other => other.id !== login.id && other.password === login.password);
  const vault = VAULTS.find(item => item.id === login.vault) ?? VAULTS[0];
  const isShown = shownId === login.id;
  const code = login.code === undefined ? '' : codeFor(login.code, Math.floor(seconds / 30));
  const left = 30 - (seconds % 30);

  const go = (next: Place) => {
    setPlace(next);
    setIsDetail(false);
    setQuery('');
    if (next !== 'all' && next !== 'security' && login.vault !== next) {
      const first = logins.find(item => item.vault === next);
      if (first) setLoginId(first.id);
    }
  };
  const open = (id: string) => {
    setLoginId(id);
    setShownId('');
    setIsDetail(true);
  };
  const copy = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value).catch(() => undefined);
    setCopied(key);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(''), 1800);
  };
  const save = (password: string, name: string, user: string) => {
    const target = making?.for;
    if (target) {
      setLogins(list =>
        list.map(item =>
          item.id === target
            ? {
                ...item,
                password,
                isBreached: false,
                history: ['You changed the password just now', ...item.history],
              }
            : item,
        ),
      );
    } else {
      const id = \`new-\${logins.length}\`;
      const vaultId: VaultId = place === 'all' || place === 'security' ? 'Personal' : place;
      setLogins(list => [
        {
          id,
          name,
          vault: vaultId,
          user,
          site: \`\${name.toLowerCase().replace(/[^a-z\\d]+/g, '')}.example\`,
          password,
          used: 'Never',
          history: ['You added it just now'],
          color: '#14663F',
          glyph: 'M14 16a5 5 0 1 0 0 .1M19 16h9M25 16v5',
        },
        ...list,
      ]);
      if (place === 'security') setPlace('all');
      open(id);
    }
    setMaking(null);
  };

  const copyButton = (key: string, label: string, value: string) => (
    <IconButton
      label={copied === key ? 'Copied' : \`Copy \${label}\`}
      tooltip={copied === key ? 'Copied' : \`Copy \${label}\`}
      icon={<Icon icon={copied === key ? CheckIcon : CopyIcon} size="md" color="inherit" />}
      variant="ghost"
      xstyle={s.touch}
      onClick={() => copy(key, value)}
    />
  );

  if (isLocked) {
    return (
      <main style={brandVars} {...stylex.props(s.locked)}>
        <BrandMark size={76} />
        <h1 {...stylex.props(s.lockedTitle)}>Keyline is locked</h1>
        <p {...stylex.props(s.lockedText)}>Ines Aguilar</p>
        <button type="button" onClick={() => setIsLocked(false)} {...stylex.props(s.unlock)}>
          Unlock with your fingerprint
        </button>
      </main>
    );
  }

  let why = '';
  if (problem === 'reused' && twin) why = \`\${twin.name} has the same password. \${PROBLEMS.reused.why}\`;
  else if (problem) why = PROBLEMS[problem].why;

  const isSecurity = place === 'security';
  const listTitle = place === 'all' || isSecurity ? 'All logins' : place;

  return (
    <main style={brandVars} {...stylex.props(s.root)}>
      <nav aria-label="Vaults" {...stylex.props(s.rail)}>
        <div {...stylex.props(s.brand)}>
          <BrandMark size={28} />
          Keyline
        </div>
        <button
          type="button"
          aria-current={place === 'all' ? 'page' : undefined}
          onClick={() => go('all')}
          {...stylex.props(s.place, place === 'all' && s.placeOn)}>
          <Icon icon={KeyRoundIcon} size="sm" color="inherit" />
          All logins
          <span {...stylex.props(s.count)}>{logins.length}</span>
        </button>
        <button
          type="button"
          aria-current={isSecurity ? 'page' : undefined}
          onClick={() => go('security')}
          {...stylex.props(s.place, isSecurity && s.placeOn)}>
          <Icon icon={ShieldIcon} size="sm" color="inherit" />
          Security
          {problems.length > 0 && <span {...stylex.props(s.count, s.countBad)}>{problems.length}</span>}
        </button>
        <div {...stylex.props(s.gap)} />
        {VAULTS.map(item => (
          <button
            key={item.id}
            type="button"
            aria-current={place === item.id ? 'page' : undefined}
            onClick={() => go(item.id)}
            {...stylex.props(s.place, place === item.id && s.placeOn)}>
            <span {...stylex.props(s.swatch)}>
              <span {...stylex.props(s.swatchDot(item.color))} />
            </span>
            {item.id}
            <span {...stylex.props(s.count)}>{logins.filter(entry => entry.vault === item.id).length}</span>
          </button>
        ))}
        <button type="button" onClick={() => setIsLocked(true)} {...stylex.props(s.place, s.bottom)}>
          <Icon icon={LockIcon} size="sm" color="inherit" />
          Lock now
        </button>
      </nav>

      {!isSecurity && (
        <section aria-label="Logins" {...stylex.props(s.list, isDetail && s.onPhoneHidden)}>
          <div {...stylex.props(s.listHead)}>
            <div {...stylex.props(s.headRow)}>
              <h2 {...stylex.props(s.h2)}>{listTitle}</h2>
              <IconButton
                label="New login"
                tooltip="New login"
                icon={<Icon icon={PlusIcon} size="md" color="inherit" />}
                variant="secondary"
                xstyle={s.touch}
                onClick={() => setMaking({for: null})}
              />
            </div>
            <div {...stylex.props(s.onlyPhone)}>
              <Selector
                label="Vault"
                isLabelHidden
                width="100%"
                size="lg"
                value={place}
                onChange={value => go(value as Place)}
                options={[
                  {value: 'all', label: 'All vaults'},
                  ...VAULTS.map(item => ({value: item.id, label: item.id})),
                ]}
              />
            </div>
            <TextInput
              label="Search logins"
              isLabelHidden
              size="lg"
              startIcon={SearchIcon}
              placeholder="Search"
              value={query}
              onChange={setQuery}
              hasClear
            />
          </div>
          {shown.length === 0 ? (
            <EmptyState isCompact title="No logins match" description="Try a site or a username." />
          ) : (
            <ul {...stylex.props(s.rows)}>
              {shown.map(item => {
                const itemProblem = problemOf(item, logins);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={item.id === login.id ? 'true' : undefined}
                      onClick={() => open(item.id)}
                      {...stylex.props(s.row, item.id === login.id && s.rowOn)}>
                      <Logo login={item} size={40} />
                      <span style={{minWidth: 0}}>
                        <span {...stylex.props(s.strong)}>{item.name}</span>
                        <span {...stylex.props(s.sub)}>{item.user}</span>
                      </span>
                      {itemProblem && (
                        <span role="img" aria-label={PROBLEMS[itemProblem].title} {...stylex.props(s.badDot)} />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {isSecurity ? (
        <section aria-label="Security" {...stylex.props(s.main, s.mainWide)}>
          <div {...stylex.props(s.inner, s.innerWide)}>
            <div {...stylex.props(s.score)}>
              <ScoreGauge score={score} />
              <div {...stylex.props(s.scoreText)}>
                <h1 {...stylex.props(s.h1)}>
                  {problems.length === 0
                    ? 'Every password is strong'
                    : \`\${problems.length} \${problems.length === 1 ? 'password needs' : 'passwords need'} changing\`}
                </h1>
                <div {...stylex.props(s.lead)}>
                  {problems.length === 0
                    ? 'None are shared between sites, and none have leaked.'
                    : \`The other \${logins.length - problems.length} are strong and used only once.\`}
                </div>
              </div>
            </div>
            {PROBLEM_IDS.map(id => {
              const found = problems.filter(entry => entry.problem === id);
              if (found.length === 0) return null;
              return (
                <section key={id} aria-label={PROBLEMS[id].title} {...stylex.props(s.section)}>
                  <h2 {...stylex.props(s.h3)}>{PROBLEMS[id].title}</h2>
                  <p {...stylex.props(s.why)}>{PROBLEMS[id].why}</p>
                  <ul {...stylex.props(s.plain)}>
                    {found.map(entry => (
                      <li key={entry.login.id} {...stylex.props(s.fix)}>
                        <Logo login={entry.login} size={40} />
                        <span style={{minWidth: 0}}>
                          <span {...stylex.props(s.strong)}>{entry.login.name}</span>
                          <span {...stylex.props(s.sub)}>{entry.login.user}</span>
                        </span>
                        <Button
                          label="Change it"
                          variant="secondary"
                          onClick={() => setMaking({for: entry.login.id})}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>
      ) : (
        <section
          aria-label={login.name}
          {...stylex.props(s.main, !isDetail && s.mainPhoneHidden)}>
          <div {...stylex.props(s.inner)}>
            <div {...stylex.props(s.back)}>
              <IconButton
                label="All logins"
                icon={<Icon icon={ArrowLeftIcon} size="md" color="inherit" />}
                variant="ghost"
                xstyle={s.touch}
                onClick={() => setIsDetail(false)}
              />
            </div>
            <div {...stylex.props(s.title)}>
              <Logo login={login} size={64} />
              <div>
                <h1 {...stylex.props(s.h1)}>{login.name}</h1>
                <div {...stylex.props(s.lead)}>{login.vault} vault</div>
              </div>
            </div>

            {problem && (
              <div {...stylex.props(s.warn)}>
                <span {...stylex.props(s.warnText)}>
                  <span {...stylex.props(s.strong, s.bad)}>{PROBLEMS[problem].title}</span>
                  {why}
                </span>
                <Button label="Change it" variant="primary" onClick={() => setMaking({for: login.id})} />
              </div>
            )}

            <div {...stylex.props(s.fields)}>
              <div {...stylex.props(s.field)}>
                <span {...stylex.props(s.fieldText)}>
                  <span {...stylex.props(s.label)}>Username</span>
                  <span {...stylex.props(s.value)}>{login.user}</span>
                </span>
                {copyButton('user', 'username', login.user)}
              </div>
              <div {...stylex.props(s.field)}>
                <span {...stylex.props(s.fieldText)}>
                  <span {...stylex.props(s.label)}>
                    Password, {(problem ? PROBLEMS[problem].title : strengthName(login.password)).toLowerCase()}
                  </span>
                  {isShown ? (
                    <span {...stylex.props(s.secret)}>
                      <Colored text={login.password} />
                    </span>
                  ) : (
                    <span aria-label="Hidden" {...stylex.props(s.secret, s.hidden)}>
                      ••••••••••••
                    </span>
                  )}
                </span>
                <IconButton
                  label={isShown ? 'Hide password' : 'Show password'}
                  tooltip={isShown ? 'Hide' : 'Show'}
                  icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="md" color="inherit" />}
                  variant="ghost"
                  xstyle={s.touch}
                  onClick={() => setShownId(isShown ? '' : login.id)}
                />
                {copyButton('password', 'password', login.password)}
              </div>
              {code && (
                <div {...stylex.props(s.field)}>
                  <span {...stylex.props(s.fieldText)}>
                    <span {...stylex.props(s.label)}>One-time code</span>
                    <span {...stylex.props(s.code)}>
                      {code.slice(0, 3)} {code.slice(3)}
                    </span>
                  </span>
                  <CodeRing left={left} />
                  {copyButton('code', 'code', code)}
                </div>
              )}
              <div {...stylex.props(s.field)}>
                <span {...stylex.props(s.fieldText)}>
                  <span {...stylex.props(s.label)}>{login.id === 'wifi' ? 'Where' : 'Website'}</span>
                  <span {...stylex.props(s.value)}>{login.site}</span>
                </span>
                {copyButton('site', 'website', login.site)}
              </div>
            </div>

            <section aria-label="Who can use it" {...stylex.props(s.section)}>
              <h2 {...stylex.props(s.h3)}>{vault.people.length === 1 ? 'Only you can use it' : 'Who can use it'}</h2>
              <div {...stylex.props(s.people)}>
                {vault.people.map(person => (
                  <span key={person} {...stylex.props(s.person)}>
                    <Avatar name={person} size={32} />
                    {person}
                  </span>
                ))}
              </div>
            </section>
            <section aria-label="History" {...stylex.props(s.section)}>
              <h2 {...stylex.props(s.h3)}>History</h2>
              <ul {...stylex.props(s.history)}>
                {login.history.map((entry, index) => (
                  <li key={\`\${index} \${entry}\`}>{entry}</li>
                ))}
              </ul>
            </section>
          </div>
        </section>
      )}

      <nav aria-label="Keyline" {...stylex.props(s.bar)}>
        <button
          type="button"
          onClick={() => go('all')}
          {...stylex.props(s.barItem, !isSecurity && s.barItemOn)}>
          <Icon icon={KeyRoundIcon} size="md" color="inherit" />
          Logins
        </button>
        <button
          type="button"
          onClick={() => go('security')}
          {...stylex.props(s.barItem, isSecurity && s.barItemOn)}>
          <Icon icon={ShieldIcon} size="md" color="inherit" />
          Security
          {problems.length > 0 && (
            <span {...stylex.props(s.countBad, s.barCount)}>{problems.length}</span>
          )}
        </button>
        <button type="button" onClick={() => setIsLocked(true)} {...stylex.props(s.barItem)}>
          <Icon icon={LockIcon} size="md" color="inherit" />
          Lock
        </button>
      </nav>

      <Dialog
        isOpen={making !== null}
        onOpenChange={next => {
          if (!next) setMaking(null);
        }}
        width={440}
        padding={5}
        purpose="form"
        aria-label="New password">
        {making && (
          <PasswordMaker
            login={logins.find(item => item.id === making.for) ?? null}
            // Every save adds a line of history, so this grows each time.
            start={logins.reduce((sum, item) => sum + item.history.length, 0) * 1000}
            onCancel={() => setMaking(null)}
            onSave={save}
          />
        )}
      </Dialog>
    </main>
  );
}
`;export{e as default};