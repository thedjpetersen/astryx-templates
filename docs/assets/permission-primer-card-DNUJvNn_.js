var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Permission Primer: the screen an app shows before the phone asks for access,
 * with a live phone beside it that shows what each answer changes.
 *
 * Frame: the ask on the left (three permissions and one button), a drawn phone
 * on the right. No app shell.
 *
 * One permission is in focus at a time. The phone shows that permission's real
 * screen with and without access. The button opens the system prompt on the
 * phone, and the answer given there is what the list and the phone show next.
 *
 * Responsive contract:
 * - >=860px: the ask beside a full phone.
 * - <860px: one column, with the top of the phone above the ask so the system
 *   prompt stays in view when the button opens it.
 *
 * Color: Chirp yellow marks what is on and the one button. It is a fill, never
 * text, so it stays readable in both schemes.
 *
 * Fixture policy: fixed people, posts, and drawn photos. No clocks, randomness,
 * or network images.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {
  BellIcon,
  CheckIcon,
  HouseIcon,
  ImageIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type PermissionId = 'notifications' | 'contacts' | 'photos';
type Answer = 'ask' | 'on' | 'some' | 'off' | 'later';

interface Permission {
  id: PermissionId;
  icon: LucideIcon;
  title: string;
  why: string;
  /** What the phone shows with and without access. */
  withIt: string;
  withoutIt: string;
  promptTitle: string;
  promptBody: string;
}

const PERMISSIONS: Permission[] = [
  {
    id: 'notifications',
    icon: BellIcon,
    title: 'Notifications',
    why: 'See replies on your lock screen.',
    withIt: 'You see Mina’s reply right away.',
    withoutIt: 'Mina’s reply waits until you open Chirp.',
    promptTitle: '“Chirp” Would Like to Send You Notifications',
    promptBody: 'Notifications may include alerts, sounds, and icon badges.',
  },
  {
    id: 'contacts',
    icon: UsersIcon,
    title: 'Contacts',
    why: 'Find the people you already know.',
    withIt: 'Four people you know are already here.',
    withoutIt: 'You start with popular accounts instead.',
    promptTitle: '“Chirp” Would Like to Access Your Contacts',
    promptBody: 'Chirp checks for matches once and doesn’t keep your list.',
  },
  {
    id: 'photos',
    icon: ImageIcon,
    title: 'Photos',
    why: 'Post a picture without leaving the app.',
    withIt: 'Your latest pictures are one tap away.',
    withoutIt: 'You pick pictures one at a time.',
    promptTitle: '“Chirp” Would Like to Access Your Photos',
    promptBody: 'Chirp only uploads the pictures you post.',
  },
];

const ANSWER_LABEL: Record<Answer, string> = {
  ask: '',
  on: 'On',
  some: '4 photos',
  off: 'Off',
  later: 'Not now',
};

const ALERTS = [
  {who: 'Mina Okafor', text: 'Save me a seat, I’m ten minutes out', when: 'now'},
  {who: 'Theo Lindqvist', text: 'mentioned you: “ask Jules, they were there”', when: '4m'},
  {who: '12 people', text: 'liked your rooftop photo', when: '1h'},
];

const FRIENDS = [
  {name: 'Mina Okafor', sub: 'In your contacts', tint: '#FFB199'},
  {name: 'Theo Lindqvist', sub: 'In your contacts', tint: '#A9D6FF'},
  {name: 'Sana Rahimi', sub: 'In your contacts', tint: '#C9E7A8'},
  {name: 'Dev Castellano', sub: 'In your contacts', tint: '#E3C5FF'},
  {name: 'Ruth Adeyemi', sub: 'Mina follows her', tint: '#FFE08A'},
  {name: 'Pablo Serrano', sub: 'Theo follows him', tint: '#A6E3D7'},
];
const POPULAR = [
  {name: 'Daily Weather', sub: '2.1M followers', tint: '#A9D6FF'},
  {name: 'Trail Photos', sub: '840K followers', tint: '#C9E7A8'},
  {name: 'Tiny Recipes', sub: '615K followers', tint: '#FFB199'},
  {name: 'City Birds', sub: '402K followers', tint: '#FFE08A'},
  {name: 'Night Trains', sub: '377K followers', tint: '#E3C5FF'},
  {name: 'Good Doors', sub: '298K followers', tint: '#A6E3D7'},
];

/** Nine tiny drawn photos: sky, ground, and one thing in the frame. */
const PHOTOS = [
  {sky: '#FF9E7A', land: '#7A3B52', sun: '#FFE3A3', x: 34, y: 34},
  {sky: '#9BD2F2', land: '#3F7D5B', sun: '#FFFFFF', x: 70, y: 26},
  {sky: '#F7D9A8', land: '#C46F3D', sun: '#8C3F2B', x: 50, y: 48},
  {sky: '#2E3A66', land: '#161D38', sun: '#F4EBC9', x: 72, y: 28},
  {sky: '#CDE8C5', land: '#5B9A66', sun: '#F28C6B', x: 40, y: 50},
  {sky: '#F4B6C6', land: '#9C5277', sun: '#FFF1D6', x: 60, y: 36},
  {sky: '#BFE3EA', land: '#E8CF9B', sun: '#FFFFFF', x: 28, y: 24},
  {sky: '#FFC46B', land: '#5C4A7E', sun: '#FFF4D1', x: 52, y: 44},
  {sky: '#A8B9E8', land: '#4C5F9C', sun: '#FFE08A', x: 74, y: 40},
];

// ============= STYLES =============

const STACK = '@media (max-width: 859px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const brandVars = {
  '--color-accent': 'light-dark(#8A5A00, #FFCB3D)',
  '--color-text-accent': 'light-dark(#7A5000, #FFD564)',
  '--color-icon-accent': 'light-dark(#7A5000, #FFD564)',
  '--color-on-accent': 'light-dark(#FFFFFF, #251B00)',
  '--color-background-body': 'light-dark(#FFF4D3, #16130C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #4A422D)',
  '--color-text-primary': 'light-dark(#221B0B, #F4EFE2)',
  '--color-text-secondary': 'light-dark(#695E45, #B9B09B)',
  '--color-border': 'light-dark(#EBDDB4, #383224)',
  '--color-neutral': 'light-dark(rgba(94, 68, 0, 0.1), rgba(255, 238, 196, 0.12))',
  '--ch-yellow': '#FFC931',
  '--ch-yellow-hover': '#FFD55C',
  '--ch-on-yellow': '#251B00',
  '--ch-row': 'light-dark(#FFFFFF, #302A1C)',
  '--ch-tile': 'light-dark(#FFEDB5, #453B21)',
  '--ch-screen': 'light-dark(#FFFFFF, #14120D)',
  '--ch-screen-soft': 'light-dark(#F5F1E6, #26221A)',
  '--ch-prompt': 'light-dark(rgba(246, 246, 248, 0.97), rgba(44, 44, 47, 0.97))',
  '--ch-prompt-text': 'light-dark(#0B0B0C, #F5F5F7)',
  '--ch-prompt-line': 'light-dark(rgba(60, 60, 67, 0.24), rgba(235, 235, 245, 0.18))',
  '--ch-prompt-action': 'light-dark(#0062CC, #5AB0FF)',
  '--ch-shadow': 'light-dark(rgba(94, 62, 0, 0.26), rgba(0, 0, 0, 0.6))',
} as CSSProperties;

const pop = stylex.keyframes({
  from: {opacity: 0, transform: 'scale(1.08)'},
  to: {opacity: 1, transform: 'none'},
});
const drop = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(-14px)'},
  to: {opacity: 1, transform: 'none'},
});

const s = stylex.create({
  stage: {
    minHeight: '100dvh',
    width: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: {default: 'center', [STACK]: 'flex-start'},
    justifyContent: 'center',
    paddingBlock: {default: 40, [STACK]: 0},
    paddingInline: {default: 32, [STACK]: 0},
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    overflowX: 'clip',
  },
  layout: {
    display: 'grid',
    width: '100%',
    maxWidth: {default: 900, [STACK]: 480},
    gridTemplateColumns: {default: 'minmax(0, 1fr) 312px', [STACK]: 'minmax(0, 1fr)'},
    columnGap: 96,
    alignItems: 'center',
  },

  // ---- ask ----
  ask: {
    order: {default: 0, [STACK]: 2},
    display: 'flex',
    flexDirection: 'column',
    paddingInline: {default: 0, [STACK]: 20},
    paddingBlock: {default: 0, [STACK]: '16px 0'},
  },
  brand: {
    display: {default: 'flex', [STACK]: 'none'},
    alignItems: 'center',
    gap: 9,
    marginBlockEnd: 32,
    fontSize: 18,
    lineHeight: '24px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  h1: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: {default: 42, [STACK]: 27},
    lineHeight: {default: '48px', [STACK]: '33px'},
    fontWeight: 720,
    letterSpacing: '-0.03em',
    textWrap: 'balance',
  },
  lead: {
    margin: 0,
    marginBlockStart: {default: 12, [STACK]: 6},
    fontSize: {default: 17, [STACK]: 15},
    lineHeight: {default: '26px', [STACK]: '22px'},
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  rows: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    margin: 0,
    marginBlockStart: {default: 28, [STACK]: 16},
    marginInline: -14,
    padding: 0,
    listStyleType: 'none',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '44px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: 14,
    width: '100%',
    boxSizing: 'border-box',
    paddingBlock: {default: 12, [STACK]: 10},
    paddingInline: 14,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  rowOn: {
    backgroundColor: {default: 'var(--ch-row)', ':hover': 'var(--ch-row)'},
    boxShadow: '0 1px 2px var(--color-shadow), 0 8px 20px -12px var(--ch-shadow)',
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: 'var(--ch-tile)',
    color: 'var(--color-text-primary)',
  },
  tileOn: {backgroundColor: 'var(--ch-yellow)', color: 'var(--ch-on-yellow)'},
  rowTitle: {display: 'block', fontSize: 16, lineHeight: '22px', fontWeight: 650},
  rowWhy: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  status: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  statusOn: {color: 'var(--color-text-primary)'},
  tick: {
    display: 'grid',
    placeItems: 'center',
    width: 20,
    height: 20,
    borderRadius: '50%',
    backgroundColor: 'var(--ch-yellow)',
    color: 'var(--ch-on-yellow)',
  },
  actions: {
    display: 'flex',
    flexDirection: {default: 'row', [STACK]: 'column'},
    alignItems: {default: 'center', [STACK]: 'stretch'},
    gap: {default: 12, [STACK]: 6},
    marginBlockStart: {default: 28, [STACK]: 8},
    marginInline: {default: 0, [STACK]: -20},
    paddingInline: {default: 0, [STACK]: 20},
    paddingBlock: {default: 0, [STACK]: '10px 8px'},
    position: {default: 'static', [STACK]: 'sticky'},
    insetBlockEnd: 0,
    zIndex: 4,
    backgroundColor: 'var(--color-background-body)',
  },
  cta: {
    minHeight: 50,
    paddingInline: 26,
    borderWidth: 0,
    borderRadius: 999,
    backgroundColor: {default: 'var(--ch-yellow)', ':hover': 'var(--ch-yellow-hover)'},
    color: 'var(--ch-on-yellow)',
    fontFamily: 'inherit',
    fontSize: 16,
    lineHeight: '22px',
    fontWeight: 700,
    cursor: 'pointer',
    transform: {default: 'none', ':active': 'scale(0.98)'},
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
  },
  quiet: {height: 44, borderRadius: 999, paddingInline: 18, fontSize: 15},
  fine: {
    margin: 0,
    marginBlockStart: {default: 20, [STACK]: 0},
    paddingBlockEnd: {default: 0, [STACK]: 24},
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textAlign: {default: 'start', [STACK]: 'center'},
  },

  // ---- phone ----
  side: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    order: {default: 1, [STACK]: 0},
    paddingBlockStart: {default: 0, [STACK]: 16},
  },
  phoneCrop: {
    width: 312,
    height: {default: 640, [STACK]: 306},
    overflow: {default: 'visible', [STACK]: 'hidden'},
    borderBlockEndWidth: {default: 0, [STACK]: 1},
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  phone: {
    position: 'relative',
    width: 312,
    height: 640,
    boxSizing: 'border-box',
    padding: 9,
    borderRadius: 52,
    backgroundColor: '#17171A',
    boxShadow:
      'inset 0 0 0 1.5px #4A4A50, 0 30px 60px -18px var(--ch-shadow), 0 8px 18px -8px var(--ch-shadow)',
  },
  screen: {
    position: 'relative',
    width: '100%',
    height: '100%',
    borderRadius: 43,
    overflow: 'hidden',
    backgroundColor: 'var(--ch-screen)',
    color: 'var(--color-text-primary)',
  },
  island: {
    position: 'absolute',
    insetBlockStart: 10,
    insetInlineStart: 'calc(50% - 42px)',
    width: 84,
    height: 24,
    borderRadius: 999,
    backgroundColor: '#000000',
    zIndex: 3,
  },
  wallpaper: {position: 'absolute', inset: 0, width: '100%', height: '100%'},
  lock: {position: 'relative', paddingInline: 12, color: '#FFFFFF', textAlign: 'center'},
  lockDate: {
    paddingBlockStart: {default: 62, [STACK]: 44},
    fontSize: 15,
    lineHeight: '20px',
    fontWeight: 600,
  },
  lockTime: {
    fontSize: {default: 74, [STACK]: 52},
    lineHeight: {default: '78px', [STACK]: '54px'},
    fontWeight: 600,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  alerts: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    margin: 0,
    marginBlockStart: {default: 118, [STACK]: 12},
    padding: 0,
    listStyleType: 'none',
    textAlign: 'start',
  },
  alert: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    paddingBlock: 9,
    paddingInline: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 252, 244, 0.93)',
    color: '#1E1808',
    animationName: {default: drop, [REDUCED]: 'none'},
    animationDuration: '380ms',
    animationFillMode: 'both',
    animationTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  },
  alertDelay: (index: number) => ({animationDelay: \`\${index * 70}ms\`}),
  alertIcon: {
    display: 'grid',
    placeItems: 'center',
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#FFC931',
  },
  alertWho: {display: 'block', fontSize: 13, lineHeight: '17px', fontWeight: 700},
  alertText: {display: 'block', fontSize: 13, lineHeight: '17px'},
  alertWhen: {alignSelf: 'start', fontSize: 12, lineHeight: '17px', color: '#6B6250'},

  app: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    paddingBlockStart: 50,
    paddingInline: 18,
  },
  appTitle: {
    fontSize: 21,
    lineHeight: '27px',
    fontWeight: 720,
    letterSpacing: '-0.02em',
  },
  peopleTitle: {marginBlockEnd: 10},
  person: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    columnGap: 11,
    alignItems: 'center',
    paddingBlock: 9,
  },
  face: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    borderRadius: '50%',
    fontSize: 14,
    fontWeight: 700,
    color: '#2A2010',
  },
  faceTint: (tint: string) => ({backgroundColor: tint}),
  personName: {
    display: 'block',
    fontSize: 14,
    lineHeight: '19px',
    fontWeight: 650,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  personSub: {
    display: 'block',
    fontSize: 13,
    lineHeight: '17px',
    color: 'var(--color-text-secondary)',
  },
  follow: {
    paddingBlock: 5,
    paddingInline: 12,
    borderRadius: 999,
    fontSize: 13,
    lineHeight: '18px',
    fontWeight: 650,
    backgroundColor: 'var(--ch-screen-soft)',
  },
  followOn: {backgroundColor: 'var(--ch-yellow)', color: 'var(--ch-on-yellow)'},
  post: {fontSize: 17, lineHeight: '24px', marginBlockEnd: 14},
  caret: {
    display: 'inline-block',
    width: 2,
    height: 19,
    marginInlineStart: 2,
    verticalAlign: '-3px',
    backgroundColor: 'var(--color-accent)',
  },
  composeBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBlockEnd: 10,
  },
  tabs: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBlockStart: 'auto',
    marginInline: -18,
    paddingBlock: '12px 26px',
    paddingInline: 30,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--color-text-primary)'},
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 3,
    marginInline: -18,
  },
  photo: {display: 'block', width: '100%', aspectRatio: '1', backgroundColor: 'var(--ch-screen-soft)'},
  picker: {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    paddingBlock: 13,
    paddingInline: 14,
    borderRadius: 14,
    backgroundColor: 'var(--ch-screen-soft)',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
  },

  // ---- system prompt ----
  scrim: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    justifyContent: 'center',
    alignItems: {default: 'center', [STACK]: 'flex-start'},
    paddingBlockStart: {default: 0, [STACK]: 46},
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
    zIndex: 2,
  },
  prompt: {
    width: 250,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'var(--ch-prompt)',
    color: 'var(--ch-prompt-text)',
    textAlign: 'center',
    animationName: {default: pop, [REDUCED]: 'none'},
    animationDuration: '200ms',
    animationTimingFunction: 'ease-out',
  },
  promptText: {paddingBlock: '18px 16px', paddingInline: 16},
  promptTitle: {margin: 0, fontSize: 15, lineHeight: '20px', fontWeight: 650, textWrap: 'balance'},
  promptBody: {margin: 0, marginBlockStart: 4, fontSize: 13, lineHeight: '17px', textWrap: 'balance'},
  promptButtons: {display: 'grid', gridTemplateColumns: '1fr 1fr'},
  promptButtonsStacked: {gridTemplateColumns: '1fr'},
  promptButton: {
    minHeight: 44,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderInlineStartWidth: {default: 1, ':first-child': 0},
    borderStyle: 'solid',
    borderColor: 'var(--ch-prompt-line)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'var(--ch-prompt-action)',
    fontFamily: 'inherit',
    fontSize: 16,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--ch-prompt-action)'},
    outlineOffset: -3,
  },
  promptButtonStacked: {borderInlineStartWidth: 0},
  promptButtonStrong: {fontWeight: 650},

  compare: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    marginBlockStart: {default: 20, [STACK]: 8},
    paddingInline: 16,
  },
  caption: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textAlign: 'center',
  },
});

// ============= PIECES =============

function Bird({size}: {size: number}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M3.2 13.4c0-5 3.6-8.6 8.1-8.6 3 0 5.2 1.6 6.3 4l3.6 1.4-3.1 1.7c-.2 4.5-3.5 7.9-7.9 7.9H4.4l2.3-2.6c-2.2-.6-3.5-2-3.5-3.8Z"
        fill="#251B00"
      />
      <circle cx="14.6" cy="9.4" r="1.15" fill="#FFC931" />
      <path d="M7.4 12.4c1.3 1.7 3.6 2.1 5.4 1" stroke="#FFC931" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function initials(name: string): string {
  const parts = name.split(' ');
  return \`\${parts[0][0]}\${parts[1][0]}\`;
}

function LockScreen({isOn}: {isOn: boolean}) {
  return (
    <>
      <svg {...stylex.props(s.wallpaper)} viewBox="0 0 294 622" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="ch-dusk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#29386B" />
            <stop offset="0.42" stopColor="#8A5A86" />
            <stop offset="0.68" stopColor="#F0936B" />
            <stop offset="1" stopColor="#FFCE77" />
          </linearGradient>
        </defs>
        <rect width="294" height="622" fill="url(#ch-dusk)" />
        <circle cx="206" cy="402" r="38" fill="#FFE6AE" />
        <path d="M0 452c58-38 108-30 156-6s94 18 138-10v186H0Z" fill="#6B3F63" />
        <path d="M0 512c70-36 124-14 176-2 46 11 86 0 118-20v132H0Z" fill="#3A2748" />
        <path d="M0 566c84-30 190-20 294-6v62H0Z" fill="#221A33" />
        <path d="M0 184c70 22 206 34 294 6" stroke="#1B1D38" strokeWidth="1.6" fill="none" />
        {[96, 124, 184].map(x => (
          <path
            key={x}
            d={\`M\${x} 200c0-8 5-13 11-13s9 4 9 8l5 2-5 2c-1 6-5 8-10 8l-12 5Z\`}
            fill="#1B1D38"
          />
        ))}
      </svg>
      <div {...stylex.props(s.lock)}>
        <div {...stylex.props(s.lockDate)}>Friday, July 17</div>
        <div {...stylex.props(s.lockTime)}>9:41</div>
        {isOn && (
          <ul {...stylex.props(s.alerts)}>
            {ALERTS.map((alert, index) => (
              <li key={alert.who} {...stylex.props(s.alert, s.alertDelay(index))}>
                <span {...stylex.props(s.alertIcon)}>
                  <Bird size={22} />
                </span>
                <span>
                  <span {...stylex.props(s.alertWho)}>{alert.who}</span>
                  <span {...stylex.props(s.alertText)}>{alert.text}</span>
                </span>
                <span {...stylex.props(s.alertWhen)}>{alert.when}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function PeopleScreen({isOn}: {isOn: boolean}) {
  const people = isOn ? FRIENDS : POPULAR;
  return (
    <div {...stylex.props(s.app)}>
      <div {...stylex.props(s.appTitle, s.peopleTitle)}>{isOn ? 'People you know' : 'Popular on Chirp'}</div>
      {people.map(person => (
        <div key={person.name} {...stylex.props(s.person)}>
          <span {...stylex.props(s.face, s.faceTint(person.tint))}>{initials(person.name)}</span>
          <span>
            <span {...stylex.props(s.personName)}>{person.name}</span>
            <span {...stylex.props(s.personSub)}>{person.sub}</span>
          </span>
          <span {...stylex.props(s.follow, isOn && s.followOn)}>Follow</span>
        </div>
      ))}
      <div {...stylex.props(s.tabs)}>
        <Icon icon={HouseIcon} size="md" color="inherit" />
        <span {...stylex.props(s.tabOn)}>
          <Icon icon={UsersIcon} size="md" color="inherit" />
        </span>
        <Icon icon={BellIcon} size="md" color="inherit" />
        <Icon icon={UserIcon} size="md" color="inherit" />
      </div>
    </div>
  );
}

function ComposeScreen({count}: {count: number}) {
  return (
    <div {...stylex.props(s.app)}>
      <div {...stylex.props(s.composeBar)}>
        <span {...stylex.props(s.appTitle)}>New post</span>
        <span {...stylex.props(s.follow, s.followOn)}>Post</span>
      </div>
      <div {...stylex.props(s.post)}>
        Rooftop dinner, finally
        <span {...stylex.props(s.caret)} />
      </div>
      {count === 0 ? (
        <div {...stylex.props(s.picker)}>
          <Icon icon={ImageIcon} size="md" color="inherit" />
          Pick a photo
        </div>
      ) : (
        <div {...stylex.props(s.grid)}>
          {PHOTOS.slice(0, count).map(photo => (
            <svg key={photo.sky} viewBox="0 0 100 100" {...stylex.props(s.photo)} aria-hidden="true">
              <rect width="100" height="100" fill={photo.sky} />
              <circle cx={photo.x} cy={photo.y} r="13" fill={photo.sun} />
              <path d="M0 68c22-16 40-12 58-3s30 6 42-4v39H0Z" fill={photo.land} />
              <path d="M0 86c30-12 62-8 100-2v16H0Z" fill={photo.land} style={{filter: 'brightness(0.72)'}} />
            </svg>
          ))}
        </div>
      )}
    </div>
  );
}

interface PromptProps {
  permission: Permission;
  onAnswer: (answer: Answer) => void;
}

function SystemPrompt({permission, onAnswer}: PromptProps) {
  const isStacked = permission.id === 'photos';
  const choices: {label: string; answer: Answer}[] = isStacked
    ? [
        {label: 'Choose Photos', answer: 'some'},
        {label: 'Allow All', answer: 'on'},
        {label: 'Don’t Allow', answer: 'off'},
      ]
    : [
        {label: 'Don’t Allow', answer: 'off'},
        {label: 'Allow', answer: 'on'},
      ];
  return (
    <div {...stylex.props(s.scrim)}>
      <div role="alertdialog" aria-label={permission.promptTitle} {...stylex.props(s.prompt)}>
        <div {...stylex.props(s.promptText)}>
          <p {...stylex.props(s.promptTitle)}>{permission.promptTitle}</p>
          <p {...stylex.props(s.promptBody)}>{permission.promptBody}</p>
        </div>
        <div {...stylex.props(s.promptButtons, isStacked && s.promptButtonsStacked)}>
          {choices.map(choice => (
            <button
              key={choice.label}
              type="button"
              onClick={() => onAnswer(choice.answer)}
              {...stylex.props(
                s.promptButton,
                isStacked && s.promptButtonStacked,
                choice.answer === 'on' && s.promptButtonStrong,
              )}>
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============= PAGE =============

const START: Record<PermissionId, Answer> = {notifications: 'ask', contacts: 'ask', photos: 'ask'};

export default function PermissionPrimerCard() {
  const [answers, setAnswers] = useState(START);
  const [focus, setFocus] = useState<PermissionId>('notifications');
  const [isAsking, setIsAsking] = useState(false);
  const [look, setLook] = useState('with');
  const [isDone, setIsDone] = useState(false);

  const current = PERMISSIONS.find(permission => permission.id === focus) ?? PERMISSIONS[0];
  const answer = answers[focus];
  const next = PERMISSIONS.find(permission => permission.id !== focus && answers[permission.id] === 'ask');
  const isOn = look === 'with';
  const allowed = PERMISSIONS.filter(
    permission => answers[permission.id] === 'on' || answers[permission.id] === 'some',
  );

  const show = (id: PermissionId) => {
    const given = answers[id];
    setFocus(id);
    setIsAsking(false);
    setLook(given === 'off' || given === 'later' ? 'without' : 'with');
  };
  const decide = (given: Answer) => {
    setAnswers({...answers, [focus]: given});
    setIsAsking(false);
    setLook(given === 'off' || given === 'later' ? 'without' : 'with');
  };
  const restart = () => {
    setAnswers(START);
    setFocus('notifications');
    setLook('with');
    setIsDone(false);
  };

  let photoCount = 0;
  if (isOn) photoCount = answers.photos === 'some' ? 4 : 9;

  const noun = current.title.toLowerCase();
  let primary: {label: string; act: () => void};
  if (isDone) primary = {label: 'Start over', act: restart};
  else if (answer === 'ask') primary = {label: \`Allow \${noun}\`, act: () => setIsAsking(true)};
  else if (next) primary = {label: \`Next, \${next.title.toLowerCase()}\`, act: () => show(next.id)};
  else primary = {label: 'Open Chirp', act: () => setIsDone(true)};

  let doneLine = 'Everything is off. Chirp still works, and you can turn things on later.';
  if (allowed.length > 0) {
    const names = allowed.map(permission => permission.title.toLowerCase());
    doneLine = \`You turned on \${names.length > 2 ? \`\${names[0]}, \${names[1]}, and \${names[2]}\` : names.join(' and ')}.\`;
  }

  let screen: ReactNode = <LockScreen isOn={isOn} />;
  if (focus === 'contacts') screen = <PeopleScreen isOn={isOn} />;
  if (focus === 'photos') screen = <ComposeScreen count={photoCount} />;

  return (
    <main style={brandVars} {...stylex.props(s.stage)}>
      <div {...stylex.props(s.layout)}>
        <section aria-label="Set up Chirp" {...stylex.props(s.ask)}>
          <div {...stylex.props(s.brand)}>
            <span {...stylex.props(s.alertIcon)}>
              <Bird size={23} />
            </span>
            Chirp
          </div>
          <h1 {...stylex.props(s.h1)}>{isDone ? 'Chirp is ready' : 'You choose what Chirp can use'}</h1>
          <p {...stylex.props(s.lead)}>
            {isDone ? doneLine : 'See what each one changes first.'}
          </p>
          <ul {...stylex.props(s.rows)}>
            {PERMISSIONS.map(permission => {
              const given = answers[permission.id];
              const isGranted = given === 'on' || given === 'some';
              const isFocused = permission.id === focus;
              return (
                <li key={permission.id}>
                  <button
                    type="button"
                    aria-pressed={isFocused}
                    onClick={() => show(permission.id)}
                    {...stylex.props(s.row, isFocused && s.rowOn)}>
                    <span {...stylex.props(s.tile, isGranted && s.tileOn)}>
                      <Icon icon={permission.icon} size="md" color="inherit" />
                    </span>
                    <span>
                      <span {...stylex.props(s.rowTitle)}>{permission.title}</span>
                      <span {...stylex.props(s.rowWhy)}>{permission.why}</span>
                    </span>
                    <span {...stylex.props(s.status, isGranted && s.statusOn)}>
                      {ANSWER_LABEL[given]}
                      {isGranted && (
                        <span {...stylex.props(s.tick)}>
                          <Icon icon={CheckIcon} size="xsm" color="inherit" />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div {...stylex.props(s.actions)}>
            <button type="button" onClick={primary.act} disabled={isAsking} {...stylex.props(s.cta)}>
              {isAsking ? 'Answer on the phone' : primary.label}
            </button>
            {!isDone && (
              <Button
                label={answer === 'ask' ? 'Not now' : 'Change'}
                variant="ghost"
                xstyle={s.quiet}
                onClick={() => (answer === 'ask' ? decide('later') : setIsAsking(true))}
              />
            )}
          </div>
          <p {...stylex.props(s.fine)}>You can change these anytime in Settings.</p>
        </section>

        <section aria-label="Preview" {...stylex.props(s.side)}>
          <div {...stylex.props(s.phoneCrop)}>
            <div {...stylex.props(s.phone)}>
              <div {...stylex.props(s.screen)}>
                <div {...stylex.props(s.island)} />
                {screen}
                {isAsking && <SystemPrompt permission={current} onAnswer={decide} />}
              </div>
            </div>
          </div>
          <div {...stylex.props(s.compare)}>
            <SegmentedControl label={\`Preview \${noun}\`} value={look} onChange={setLook}>
              <SegmentedControlItem value="with" label={\`With \${noun}\`} />
              <SegmentedControlItem value="without" label="Without" />
            </SegmentedControl>
            <div role="status" {...stylex.props(s.caption)}>
              {isOn ? current.withIt : current.withoutIt}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
`;export{e as default};