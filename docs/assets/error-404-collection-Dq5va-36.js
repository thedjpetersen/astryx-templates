var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * 404 & Error Page Collection — five error pages for Skerry, a small ferry
 * line. One sea, five kinds of trouble: a missing page, a closed one, a
 * breakdown, planned work, and no connection.
 *
 * Frame: LayoutHeader (mark, error switcher) | LayoutContent, one full-height
 * scene. The words and the way out sit in the sky; the error code floats in
 * the water below them. The zero in every code is a life ring.
 *
 * Every page has a way out that works: search, a crew code, a retry, a text
 * when service is back, or saved pages. When it works the code sinks and the
 * ferry sails across.
 *
 * Responsive contract:
 * - >=1100px: words at the left, the code at the right, ferry below the words.
 * - <1100px: words on top, the code centered under them.
 * - <=640px: the switcher takes its own row.
 *
 * Container policy: no cards. Only lists that open over the scene get a
 * surface of their own.
 *
 * Fixture policy: fixed pages, sailings, and codes. Timers run only after a
 * press. No clocks, randomness, or network art.
 */

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowRightIcon, SearchIcon} from 'lucide-react';

// ============= FIXTURES =============

type Trouble = '404' | '403' | '500' | '503' | 'offline';

interface SitePage {
  path: string;
  title: string;
  words: string;
  lines: [string, string][];
}

const PAGES: SitePage[] = [
  {path: '/islands/hest', title: 'Hest', words: 'island hesk beach seals visit', lines: [['Crossing', '35 minutes'], ['Next boat', '14:10'], ['Last boat back', '19:45']]},
  {path: '/timetable', title: 'Timetable', words: 'times schedule sailings when today', lines: [['Hest', '14:10'], ['Vannoy', '14:40'], ['Little Orrin', '15:25']]},
  {path: '/tickets', title: 'Tickets and fares', words: 'price cost buy book pass', lines: [['Adult', '£8.40'], ['Child', '£4.20'], ['Bicycle', 'Free']]},
  {path: '/islands/vannoy', title: 'Vannoy', words: 'island lighthouse hostel visit', lines: [['Crossing', '65 minutes'], ['Next boat', '14:40'], ['Last boat back', '18:30']]},
  {path: '/cars', title: 'Bring a car', words: 'vehicle van motorbike drive deck', lines: [['Car and driver', '£31.00'], ['Motorbike', '£14.50'], ['Check in', '30 minutes early']]},
  {path: '/islands/little-orrin', title: 'Little Orrin', words: 'island puffins cliffs visit', lines: [['Crossing', '50 minutes'], ['Next boat', '15:25'], ['Last boat back', '17:50']]},
  {path: '/dogs', title: 'Dogs on board', words: 'pets animals cat', lines: [['Dogs', 'Free, on a lead'], ['Where', 'Any deck'], ['Water bowls', 'By the bar']]},
  {path: '/lost-property', title: 'Lost property', words: 'found missing left behind coat phone', lines: [['Office', 'Pier Road'], ['Open', '08:00 to 18:00'], ['We keep things', '90 days']]},
];

const WANTED = '/islands/hesk';
const CREW_CODE = '4417';

const WORKS: [string, string, 'done' | 'now' | 'next'][] = [
  ['Hull cleaned', '2:10', 'done'],
  ['New booking system going in', 'Since 3:30', 'now'],
  ['Back in the water', '6:00', 'next'],
];

const SAVED = [PAGES[1], PAGES[2], PAGES[4]];

const TROUBLES: {id: Trouble; label: string}[] = [
  {id: '404', label: '404'},
  {id: '403', label: '403'},
  {id: '500', label: '500'},
  {id: '503', label: '503'},
  {id: 'offline', label: 'Offline'},
];

/** Each kind of trouble has its own weather. Offline is always night. */
const WEATHER: Record<Trouble, CSSProperties> = {
  '404': {'--sk-sky': 'light-dark(#D9E6DF, #0C1A1C)', '--sk-back': 'light-dark(#5E9C96, #1B4C4C)', '--sk-sea': 'light-dark(#0F4F55, #0A3136)', '--sk-code': 'light-dark(#143B40, #D9E6DF)', '--sk-haze': 'light-dark(#C3D6CE, #132729)'} as CSSProperties,
  '403': {'--sk-sky': 'light-dark(#F9CDBE, #23100F)', '--sk-back': 'light-dark(#B45A62, #5A2532)', '--sk-sea': 'light-dark(#6B2340, #45162B)', '--sk-code': 'light-dark(#54172F, #F9CDBE)', '--sk-haze': 'light-dark(#F2B7A4, #331817)'} as CSSProperties,
  '500': {'--sk-sky': 'light-dark(#F8C64B, #1D1708)', '--sk-back': 'light-dark(#6C7F8E, #324252)', '--sk-sea': 'light-dark(#22344A, #17263A)', '--sk-code': 'light-dark(#1B2A3D, #F8C64B)', '--sk-haze': 'light-dark(#EDB52F, #2C230C)'} as CSSProperties,
  '503': {'--sk-sky': 'light-dark(#C4D9F7, #0B1526)', '--sk-back': 'light-dark(#5B8BD9, #1F437D)', '--sk-sea': 'light-dark(#1C4796, #15356F)', '--sk-code': 'light-dark(#153873, #C4D9F7)', '--sk-haze': 'light-dark(#ADC8F0, #132340)'} as CSSProperties,
  offline: {'--sk-sky': '#141B36', '--sk-back': '#26356A', '--sk-sea': '#0A1026', '--sk-code': '#E8EBFA', '--sk-haze': '#1C2547', colorScheme: 'dark'} as CSSProperties,
};

const RED = '#E2452D';
const WHITE = '#FFFFFF';

// ============= STYLES =============

const theme = {
  '--color-background-body': 'var(--sk-sky)',
  '--color-background-surface': 'var(--sk-sky)',
  '--color-background-popover': 'light-dark(#FFFFFF, color-mix(in srgb, var(--sk-sky) 88%, white))',
  '--color-accent': 'light-dark(#14282B, #F3F6F4)',
  '--color-on-accent': 'light-dark(#FFFFFF, #14282B)',
  '--color-text-primary': 'light-dark(#14282B, #F3F6F4)',
  '--color-text-secondary': 'light-dark(rgba(20, 40, 43, 0.8), rgba(243, 246, 244, 0.76))',
  '--color-border-emphasized': 'light-dark(rgba(20, 40, 43, 0.5), rgba(243, 246, 244, 0.42))',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const bob = stylex.keyframes({
  '0%': {transform: 'translateY(0) rotate(-2.4deg)'},
  '50%': {transform: 'translateY(9px) rotate(1.8deg)'},
  '100%': {transform: 'translateY(0) rotate(-2.4deg)'},
});
const sway = stylex.keyframes({
  '0%': {transform: 'translateX(0)'},
  '100%': {transform: 'translateX(-240px)'},
});
const puff = stylex.keyframes({
  '0%': {transform: 'translate(0, 0) scale(0.3)', opacity: 0},
  '15%': {opacity: 0.9},
  '100%': {transform: 'translate(96px, -112px) scale(1.9)', opacity: 0},
});
const sweep = stylex.keyframes({
  '0%': {transform: 'rotate(-9deg)'},
  '50%': {transform: 'rotate(12deg)'},
  '100%': {transform: 'rotate(-9deg)'},
});

const s = stylex.create({
  root: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--sk-sky)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    fontSize: 16,
    lineHeight: '24px',
    transitionProperty: 'background-color',
    transitionDuration: {default: '500ms', [REDUCED]: '0ms'},
  },
  header: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 10, fontSize: 20, fontWeight: 750, letterSpacing: '-0.03em', marginInlineEnd: 'auto'},
  switcher: {width: {default: 'auto', [PHONE]: '100%'}},

  stage: {position: 'relative', minHeight: {default: 660, [PHONE]: 700}, height: '100%', overflow: 'hidden'},
  svg: {position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%'},
  water: {fill: 'var(--sk-sea)', transitionProperty: 'fill', transitionDuration: '500ms'},
  waterBack: {fill: 'var(--sk-back)', transitionProperty: 'fill', transitionDuration: '500ms'},
  swayA: {animationName: {default: sway, [REDUCED]: 'none'}, animationDuration: '11s', animationTimingFunction: 'linear', animationIterationCount: 'infinite'},
  swayB: {animationName: {default: sway, [REDUCED]: 'none'}, animationDuration: '19s', animationTimingFunction: 'linear', animationIterationCount: 'infinite', animationDirection: 'reverse'},
  digit: {fill: 'var(--sk-code)', fontFamily: 'var(--font-family-heading)', fontWeight: 800, textAnchor: 'middle'},
  bob: (delay: string) => ({
    animationName: {default: bob, [REDUCED]: 'none'},
    animationDuration: '6.5s',
    animationDelay: delay,
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
    transformBox: 'fill-box',
    transformOrigin: '50% 80%',
  }),
  slide: {transitionProperty: 'transform', transitionTimingFunction: 'cubic-bezier(0.5, 0, 0.2, 1)', transitionDuration: {default: '2400ms', [REDUCED]: '0ms'}},
  sink: {transitionProperty: 'transform', transitionTimingFunction: 'cubic-bezier(0.6, 0, 0.8, 0.4)', transitionDuration: {default: '1300ms', [REDUCED]: '0ms'}},
  puff: (delay: string) => ({
    fill: 'var(--sk-code)',
    opacity: 0,
    animationName: {default: puff, [REDUCED]: 'none'},
    animationDuration: '4.8s',
    animationDelay: delay,
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
    transformBox: 'fill-box',
    transformOrigin: 'center',
  }),
  beam: {animationName: {default: sweep, [REDUCED]: 'none'}, animationDuration: '7s', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite', transitionProperty: 'opacity', transitionDuration: '600ms'},

  words: {
    position: 'relative',
    zIndex: 1,
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 1312,
    marginInline: 'auto',
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 56, [PHONE]: 20},
  },
  column: {maxWidth: 416},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 56, [PHONE]: 38}, lineHeight: {default: '58px', [PHONE]: '40px'}, fontWeight: 750, letterSpacing: '-0.042em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 16, [PHONE]: 10}, marginBlockEnd: {default: 24, [PHONE]: 16}, fontSize: {default: 18, [PHONE]: 16}, lineHeight: {default: '27px', [PHONE]: '23px'}, color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  path: {fontWeight: 650, color: 'var(--color-text-primary)', overflowWrap: 'anywhere'},
  row: {display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8},
  grow: {flexGrow: 1, flexBasis: 200, minWidth: 0},
  tall: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  note: {margin: 0, marginBlockStart: 12, fontSize: 15, lineHeight: '22px', color: 'var(--color-text-secondary)'},

  finder: {position: 'relative'},
  results: {
    position: 'absolute',
    zIndex: 2,
    insetInline: 0,
    insetBlockStart: 52,
    margin: 0,
    padding: 6,
    listStyle: 'none',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-popover)',
    boxShadow: 'var(--shadow-high)',
  },
  result: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 44,
    paddingInline: 12,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    color: 'inherit',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  resultTitle: {fontWeight: 600, flexGrow: 1},
  resultPath: {fontSize: 14, color: 'var(--color-text-secondary)', display: {default: 'inline', [PHONE]: 'none'}},
  none: {padding: 12, color: 'var(--color-text-secondary)'},

  facts: {margin: 0, marginBlockStart: 4, marginBlockEnd: 24, padding: 0, listStyle: 'none'},
  fact: {display: 'flex', justifyContent: 'space-between', gap: 16, paddingBlock: 9, borderBlockEndWidth: 1, borderBlockEndStyle: 'solid', borderBlockEndColor: 'var(--color-border-emphasized)', fontVariantNumeric: 'tabular-nums'},
  factValue: {fontWeight: 650, textAlign: 'end'},
  works: {margin: 0, marginBlockEnd: {default: 24, [PHONE]: 16}, padding: 0, listStyle: 'none', display: 'grid', gap: {default: 10, [PHONE]: 6}},
  work: {display: 'grid', gridTemplateColumns: '18px minmax(0, 1fr) auto', columnGap: 10, alignItems: 'center'},
  workLine: {fontSize: 15, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  strong: {fontWeight: 650},

  phoneLine: {position: 'absolute', zIndex: 1, insetInline: 0, insetBlockEnd: {default: 28, [PHONE]: 20}, color: 'rgba(255,255,255,0.86)', fontSize: 15, lineHeight: '22px'},
  phoneIn: {boxSizing: 'border-box', width: '100%', maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
});

// ============= DRAWING =============

/**
 * Zero until measured. The ferry slides whenever its place changes, so drawing
 * it at a guessed size first would sail it across the page on load.
 */
function useSize(ref: RefObject<HTMLElement | null>): {w: number; h: number} {
  const [size, setSize] = useState({w: 0, h: 0});
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setSize({w: node.clientWidth, h: node.clientHeight});
    const watch = new ResizeObserver(([entry]) => setSize({w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height)}));
    watch.observe(node);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}

/** A swell that repeats every 240px, with one spare length to slide along. */
function swell(width: number, y: number, bottom: number, height: number): string {
  let d = \`M-10 \${y}\`;
  for (let x = -10; x < width + 260; x += 120) {
    const lift = Math.round((x + 10) / 120) % 2 === 0 ? -height : height;
    d += \`q60 \${lift} 120 0\`;
  }
  return \`\${d}V\${bottom}H-10Z\`;
}

function SkerryMark() {
  return (
    <svg width="30" height="26" viewBox="0 0 30 26" aria-hidden>
      <path d="M2 13H28L24 20H6.500Z" fill={RED} />
      <path d="M9 13V7H19V13Z" fill="currentColor" />
      <path d="M14 7V2H18V7Z" fill="currentColor" />
      <path d="M1 23.500q3.500-2.600 7 0t7 0 7 0 7 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Ferry({isSmoking}: {isSmoking: boolean}) {
  return (
    <g>
      {isSmoking &&
        ['0s', '-1.2s', '-2.4s', '-3.6s'].map(delay => <circle key={delay} cx={-34} cy={-140} r={22} {...stylex.props(s.puff(delay))} />)}
      <path d="M-46 -132H-14L-20 -98H-46Z" fill={RED} />
      <path d="M-46 -132H-14L-15.500 -123H-46Z" fill="#14282B" />
      <rect x={-104} y={-74} width={214} height={36} rx={5} fill={WHITE} />
      <rect x={-72} y={-104} width={142} height={34} rx={5} fill={WHITE} />
      <path d="M44 -126H74Q80 -126 82 -120L87 -102H44Z" fill={WHITE} />
      <path d="M52 -120H71L76 -108H52Z" fill="#14282B" />
      {[-60, -36, -12, 12, 36].map(x => (
        <rect key={x} x={x} y={-94} width={15} height={13} rx={3} fill="#14282B" />
      ))}
      {[-90, -66, -42, -18, 6, 30, 54, 78].map(x => (
        <circle key={x} cx={x + 6} cy={-56} r={5.500} fill="#14282B" />
      ))}
      <path d="M-150 -44H178Q160 -8 138 30H-122Q-144 14 -150 -44Z" fill={RED} />
      <path d="M-149 -32H172L166 -20H-146Z" fill={WHITE} />
      <path d="M-128 -44V-66M-128 -66L-150 -60L-128 -54" fill={WHITE} stroke="var(--color-text-primary)" strokeWidth={2} />
    </g>
  );
}

function LifeRing({r}: {r: number}) {
  const band = r * 0.44;
  const mid = r - band / 2;
  const quarter = (2 * Math.PI * mid) / 4;
  return (
    <g>
      <circle r={mid} fill="none" stroke={WHITE} strokeWidth={band} />
      <circle r={mid} fill="none" stroke={RED} strokeWidth={band} strokeDasharray={\`\${quarter * 0.5} \${quarter * 0.5}\`} strokeDashoffset={quarter * 0.25} />
      <circle r={r + 3} fill="none" stroke="var(--sk-code)" strokeWidth={Math.max(2.5, r * 0.028)} />
      {[45, 135, 225, 315].map(a => (
        <rect key={a} x={-r * 0.06} y={-r - 6} width={r * 0.12} height={band + 9} rx={3} fill="var(--sk-code)" transform={\`rotate(\${a})\`} />
      ))}
    </g>
  );
}

function Gull({x, y, size}: {x: number; y: number; size: number}) {
  return (
    <g transform={\`translate(\${x} \${y}) scale(\${size})\`}>
      <path d="M-4 0V-12M6 0V-12" stroke="#E08A1E" strokeWidth={3} />
      <path d="M-44 -20Q-20 -48 14 -44Q20 -64 36 -62Q50 -58 48 -44Q44 -14 6 -10Q-20 -8 -44 -20Z" fill={WHITE} />
      <path d="M-52 -18Q-26 -42 10 -34Q0 -14 -52 -18Z" fill="#8296A0" />
      <path d="M48 -52L64 -47L48 -43Z" fill="#E08A1E" />
      <circle cx={38} cy={-51} r={2.800} fill="#14282B" />
    </g>
  );
}

function Lighthouse({x, water, size, isLit}: {x: number; water: number; size: number; isLit: boolean}) {
  return (
    <g transform={\`translate(\${x} \${water}) scale(\${size})\`}>
      <g transform="translate(0 -402)">
        <g style={{opacity: isLit ? 1 : 0}} {...stylex.props(s.beam)}>
          <radialGradient id="sk-beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="390">
            <stop offset="0" stopColor="#FFE28A" stopOpacity="0.75" />
            <stop offset="1" stopColor="#FFE28A" stopOpacity="0" />
          </radialGradient>
          <path d="M0 0L-1300 -230V210Z" fill="url(#sk-beam)" />
          <path d="M0 0L1300 -170V190Z" fill="url(#sk-beam)" />
        </g>
      </g>
      <path d="M-46 0L-32 -366H32L46 0Z" fill={WHITE} />
      <path d="M-42.500 -92L-38.500 -184H38.500L42.500 -92Z" fill={RED} />
      <path d="M-35.500 -276L-32 -366H32L35.500 -276Z" fill={RED} />
      <path d="M0 -366H32L46 0H0Z" fill="#0A1026" fillOpacity={0.16} />
      <path d="M-11 -34V-58A11 11 0 0 1 11 -58V-34Z" fill="#0A1026" transform="translate(0 24)" />
      <rect x={-7} y={-240} width={14} height={22} rx={7} fill="#0A1026" />
      <rect x={-46} y={-376} width={92} height={11} rx={3} fill="#E8EBFA" />
      <rect x={-24} y={-424} width={48} height={48} fill={isLit ? '#FFE28A' : '#2B3769'} />
      <path d="M-24 -424V-376M-8 -424V-376M8 -424V-376M24 -424V-376" stroke="#E8EBFA" strokeWidth={3} />
      <path d="M-32 -422Q0 -474 32 -422Z" fill={RED} />
      <path d="M-190 40Q-150 -26 -96 -18Q-60 -48 0 -30Q66 -52 104 -14Q150 -18 196 40Z" fill="#33407A" />
    </g>
  );
}

function Scene({trouble, isSolved, w, h}: {trouble: Trouble; isSolved: boolean; w: number; h: number}) {
  const isWide = w >= 1100;
  const isPhone = w <= 640;
  const water = Math.round(h * (isPhone ? 0.77 : 0.8));
  const size = isWide ? Math.min(w * 0.31, h * 0.6, 600) : Math.min(w * 0.49, h * 0.42);
  const mid = isWide ? w * 0.5 + Math.min(w, 1312) * 0.165 : w / 2;
  const gap = size * 0.66;
  const base = water + size * 0.09;
  const isOffline = trouble === 'offline';
  const isDocked = trouble === '503' && !isSolved;
  const boat = isPhone ? 0.52 : isWide ? 0.92 : 0.7;
  const home = isWide ? w / 2 - Math.min(w, 1312) / 2 + 180 : isPhone ? 92 : w * 0.2;
  const goal = isWide ? (isOffline ? mid - 260 : mid) : w * (isOffline ? 0.3 : 0.56);
  const boatX = isSolved ? goal : home;
  const boatY = isDocked ? water - 74 * boat : water - 14 * boat;
  const tilt = trouble === '500' && !isSolved ? 5 : 0;
  // On narrow screens the ferry would sit on top of the code, so it waits off stage.
  const boatIn = isWide || isSolved ? boatX : -240;
  const lampX = isWide ? mid + 90 : w * 0.66;
  const lampSize = isPhone ? 0.74 : isWide ? Math.min(1.3, h / 680) : 1.05;
  // Stars stay clear of the words.
  const starLeft = isWide ? w * 0.4 : 0;
  const starTop = isWide ? 0 : 290;
  const digits = isOffline ? [] : trouble.split('');

  return (
    <svg viewBox={\`0 0 \${w} \${h}\`} role="img" aria-label={isOffline ? 'A lighthouse at night' : \`The number \${trouble} floating in the sea\`} {...stylex.props(s.svg)}>
      {isOffline ? (
        <g fill={WHITE}>
          {Array.from({length: 46}, (_, i) => (
            <circle key={i} cx={starLeft + ((i * 397) % 1000) * ((w - starLeft) / 1000)} cy={starTop + ((i * 211) % 620) * ((water - starTop) / 700)} r={i % 7 === 0 ? 2.2 : 1.2} fillOpacity={i % 3 === 0 ? 0.8 : 0.4} />
          ))}
        </g>
      ) : (
        <circle cx={isWide ? mid : w / 2} cy={water} r={Math.min(w * 0.48, h * 0.66)} fill="var(--sk-haze)" />
      )}
      <g {...stylex.props(s.swayB)}>
        <path d={swell(w, water - 14, h + 20, 22)} {...stylex.props(s.waterBack)} />
      </g>

      {isOffline && <Lighthouse x={lampX} water={water} size={lampSize} isLit={isSolved} />}

      {isDocked && isWide && (
        <g stroke="var(--sk-code)" strokeWidth={7} fill="none">
          <path d={\`M\${home - 188} \${water + 70}V\${water - 222}H\${home + 196}V\${water + 70}\`} strokeLinejoin="round" />
          <path d={\`M\${home - 188} \${water - 178}L\${home - 140} \${water - 222}M\${home + 196} \${water - 178}L\${home + 148} \${water - 222}\`} />
          <path d={\`M\${home - 86} \${water - 222}V\${water - 112}M\${home + 96} \${water - 222}V\${water - 112}\`} strokeWidth={3} />
        </g>
      )}

      <g style={{transform: \`translateY(\${isSolved ? size * 1.4 : 0}px)\`}} {...stylex.props(s.sink)}>
        {digits.map((digit, i) => {
          const x = mid + (i - 1) * gap;
          const delay = \`\${-i * 2.1}s\`;
          return (
            <g key={\`\${trouble}-\${i}\`} {...stylex.props(s.bob(delay))}>
              {digit === '0' ? (
                <g transform={\`translate(\${x} \${base - size * 0.35})\`}>
                  <LifeRing r={size * 0.322} />
                </g>
              ) : (
                <text x={x} y={base} fontSize={size} {...stylex.props(s.digit)}>
                  {digit}
                </text>
              )}
              {i === 0 && trouble === '404' && <Gull x={x + size * 0.09} y={base - size * 0.7} size={size / 480} />}
            </g>
          );
        })}
      </g>

      <g style={{transform: \`translate(\${boatIn}px, \${boatY}px)\`}} {...stylex.props(s.slide)}>
        <g transform={\`rotate(\${tilt}) scale(\${boat})\`}>
          <Ferry isSmoking={trouble === '500' && !isSolved} />
        </g>
      </g>

      <g {...stylex.props(s.swayA)}>
        <path d={swell(w, water + 4, h + 20, 26)} fillOpacity={0.93} {...stylex.props(s.water)} />
      </g>

      {trouble === '403' && !isSolved && (
        <g>
          <path d={Array.from({length: Math.ceil(w / 92) + 1}, (_, i) => \`\${i === 0 ? 'M' : 'L'}\${i * 92 - 20} \${water + 20 + (i % 2) * 7}\`).join('')} fill="none" stroke={WHITE} strokeOpacity={0.6} strokeWidth={3} />
          {Array.from({length: Math.ceil(w / 92) + 1}, (_, i) => (
            <g key={i} transform={\`translate(\${i * 92 - 20} \${water + 20 + (i % 2) * 7})\`}>
              <circle r={isPhone ? 13 : 19} fill={i % 2 ? WHITE : '#FF7A4F'} />
              <rect x={isPhone ? -13 : -19} y={-4} width={isPhone ? 26 : 38} height={8} fill="#54172F" fillOpacity={0.8} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ============= WAYS OUT =============

function Facts({page}: {page: SitePage}) {
  return (
    <ul {...stylex.props(s.facts)}>
      {page.lines.map(([name, value]) => (
        <li key={name} {...stylex.props(s.fact)}>
          <span>{name}</span>
          <span {...stylex.props(s.factValue)}>{value}</span>
        </li>
      ))}
    </ul>
  );
}

function Words({title, children}: {title: string; children: ReactNode}) {
  return (
    <div {...stylex.props(s.column)}>
      <h1 {...stylex.props(s.h1)}>{title}</h1>
      {children}
    </div>
  );
}

interface WayOut {
  isSolved: boolean;
  onSolve: () => void;
  onReset: () => void;
}

function Missing({isSolved, onSolve, onReset}: WayOut) {
  const [query, setQuery] = useState('');
  const [arrived, setArrived] = useState<SitePage | null>(null);
  const text = query.trim().toLowerCase();
  const matches = text === '' ? [] : PAGES.filter(page => \`\${page.title} \${page.path} \${page.words}\`.toLowerCase().includes(text)).slice(0, 4);
  const go = (page: SitePage) => {
    setArrived(page);
    onSolve();
  };
  if (isSolved && arrived) {
    return (
      <Words title={arrived.title}>
        <p {...stylex.props(s.lede)}>Found it. Here is what most people come to this page for.</p>
        <Facts page={arrived} />
        <Button
          size="lg"
          xstyle={s.tall}
          label="Get lost again"
          onClick={() => {
            setQuery('');
            setArrived(null);
            onReset();
          }}
        />
      </Words>
    );
  }
  return (
    <Words title="This page drifted off">
      <p {...stylex.props(s.lede)}>
        There is nothing at <span {...stylex.props(s.path)}>{WANTED}</span>. It may have moved, or the link has a typo.
      </p>
      <div {...stylex.props(s.finder)}>
        <TextInput
          label="Search Skerry"
          isLabelHidden
          placeholder="Try tickets, dogs, or an island"
          startIcon={SearchIcon}
          hasClear
          value={query}
          onChange={setQuery}
          onEnter={() => matches[0] && go(matches[0])}
          controlStyle={{height: 44, fontSize: 16, backgroundColor: 'var(--color-background-popover)'}}
          width="100%"
        />
        {text !== '' && (
          <ul aria-label="Pages found" {...stylex.props(s.results)}>
            {matches.map(page => (
              <li key={page.path}>
                <button type="button" onClick={() => go(page)} {...stylex.props(s.result)}>
                  <span {...stylex.props(s.resultTitle)}>{page.title}</span>
                  <span {...stylex.props(s.resultPath)}>{page.path}</span>
                  <Icon icon={ArrowRightIcon} size="sm" color="secondary" />
                </button>
              </li>
            ))}
            {matches.length === 0 && <li {...stylex.props(s.none)}>No page mentions “{query.trim()}”.</li>}
          </ul>
        )}
      </div>
      <div style={{marginTop: 12}} {...stylex.props(s.row)}>
        <Button size="lg" label="Did you mean Hest?" onClick={() => go(PAGES[0])} xstyle={s.tall} />
      </div>
    </Words>
  );
}

function Closed({isSolved, onSolve, onReset}: WayOut) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  if (isSolved) {
    return (
      <Words title="The boom is up">
        <p {...stylex.props(s.lede)}>Welcome back. You can see the crew pages on this device until midnight.</p>
        <Button size="lg" xstyle={s.tall} label="Sign out" onClick={() => {
          setCode('');
          onReset();
        }} />
      </Words>
    );
  }
  return (
    <Words title="This harbor is for crew">
      <p {...stylex.props(s.lede)}>The page is here, but you need a crew code to open it. Yours is on the back of your badge.</p>
      <form
        noValidate
        onSubmit={event => {
          event.preventDefault();
          if (code.trim() === CREW_CODE) onSolve();
          else setError(code.trim() === '' ? 'Enter your crew code' : 'That code does not open this page');
        }}
        {...stylex.props(s.row)}>
        <div {...stylex.props(s.grow)}>
          <TextInput
            label="Crew code"
            isLabelHidden
            placeholder="Crew code"
            value={code}
            onChange={value => {
              setCode(value);
              setError('');
            }}
            status={error ? {type: 'error', message: error} : undefined}
            controlStyle={{height: 44, fontSize: 16, backgroundColor: 'var(--color-background-popover)'}}
            width="100%"
          />
        </div>
        <Button type="submit" variant="primary" label="Open" xstyle={s.tall} />
      </form>
      <p {...stylex.props(s.note)}>The demo code is {CREW_CODE}.</p>
    </Words>
  );
}

function Broken({isSolved, onSolve, onReset}: WayOut) {
  const [tries, setTries] = useState(0);
  const [isBusy, setBusy] = useState(false);
  useEffect(() => {
    if (!isBusy) return;
    const timer = setTimeout(() => {
      setBusy(false);
      setTries(tries + 1);
      if (tries >= 1) onSolve();
    }, 1400);
    return () => clearTimeout(timer);
  }, [isBusy, tries, onSolve]);
  if (isSolved) {
    return (
      <Words title="Under way again">
        <p {...stylex.props(s.lede)}>The page loaded on the second try. Nothing you typed was lost.</p>
        <Button size="lg" xstyle={s.tall} label="Break it again" onClick={() => {
          setTries(0);
          onReset();
        }} />
      </Words>
    );
  }
  return (
    <Words title="Our engine cut out">
      <p {...stylex.props(s.lede)}>Something broke on our side while loading this page. The boats are fine, and so is your booking.</p>
      <div {...stylex.props(s.row)}>
        <Button size="lg" variant="primary" label="Try again" isLoading={isBusy} onClick={() => setBusy(true)} xstyle={s.tall} />
      </div>
      <p role="status" {...stylex.props(s.note)}>
        {isBusy ? 'Turning it over…' : tries > 0 ? 'Still nothing. One more try often does it.' : 'If you call us, mention report K-2207.'}
      </p>
    </Words>
  );
}

function Working({isSolved, onSolve, onReset}: WayOut) {
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  if (isSolved) {
    return (
      <Words title="Back in the water">
        <p {...stylex.props(s.lede)}>Bookings are open. We sent a text to {sentTo}.</p>
        <Button size="lg" xstyle={s.tall} label="Back to the dock" onClick={() => {
          setSentTo('');
          setNumber('');
          onReset();
        }} />
      </Words>
    );
  }
  return (
    <Words title="In dock until 6:00">
      <p {...stylex.props(s.lede)}>We are fitting a new booking system tonight. Boats still leave on time.</p>
      <ul {...stylex.props(s.works)}>
        {WORKS.map(([name, when, state]) => (
          <li key={name} {...stylex.props(s.work)}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <circle cx="9" cy="9" r="7" fill={state === 'done' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
              {state === 'now' && <path d="M9 9V2A7 7 0 0 1 9 16Z" fill="currentColor" />}
            </svg>
            <span {...stylex.props(state === 'now' && s.strong)}>{name}</span>
            <span {...stylex.props(s.workLine)}>{when}</span>
          </li>
        ))}
      </ul>
      {sentTo ? (
        <div role="status" {...stylex.props(s.row)}>
          <span {...stylex.props(s.grow)}>We will text {sentTo} at 6:00.</span>
          <Button size="lg" variant="primary" label="Skip to 6:00" onClick={onSolve} />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={event => {
            event.preventDefault();
            if (number.replace(/\\D/g, '').length < 7) setError(number.trim() === '' ? 'Enter a mobile number' : 'That number looks short');
            else setSentTo(number.trim());
          }}
          {...stylex.props(s.row)}>
          <div {...stylex.props(s.grow)}>
            <TextInput
              label="Mobile number"
              isLabelHidden
              placeholder="Mobile number"
              autoComplete="tel"
              value={number}
              onChange={value => {
                setNumber(value);
                setError('');
              }}
              status={error ? {type: 'error', message: error} : undefined}
              controlStyle={{height: 44, fontSize: 16, backgroundColor: 'var(--color-background-popover)'}}
              width="100%"
            />
          </div>
          <Button type="submit" variant="primary" label="Text me" xstyle={s.tall} />
        </form>
      )}
    </Words>
  );
}

function Offline({isSolved, onSolve, onReset}: WayOut) {
  const [open, setOpen] = useState<SitePage | null>(null);
  if (isSolved) {
    return (
      <Words title="There you are">
        <p {...stylex.props(s.lede)}>You are connected again and this page is up to date.</p>
        <Button size="lg" xstyle={s.tall} label="Drop the signal" onClick={onReset} />
      </Words>
    );
  }
  if (open) {
    return (
      <Words title={open.title}>
        <p {...stylex.props(s.lede)}>Saved on this phone at 11:20. Times may have changed since.</p>
        <Facts page={open} />
        <Button size="lg" xstyle={s.tall} label="Back" onClick={() => setOpen(null)} />
      </Words>
    );
  }
  return (
    <Words title="You are out of range">
      <p {...stylex.props(s.lede)}>There is no signal past the headland. These pages are saved on your phone.</p>
      <div {...stylex.props(s.row)}>
        {SAVED.map(page => (
          <Button key={page.path} size="lg" label={page.title} onClick={() => setOpen(page)} />
        ))}
      </div>
      <div style={{marginTop: 16}}>
        <Button size="lg" variant="primary" label="Look for a signal" onClick={onSolve} xstyle={s.tall} />
      </div>
    </Words>
  );
}

const WAYS_OUT: Record<Trouble, (props: WayOut) => ReactNode> = {'404': Missing, '403': Closed, '500': Broken, '503': Working, offline: Offline};

// ============= PAGE =============

export default function Error404Collection() {
  const [trouble, setTrouble] = useState<Trouble>('404');
  const [isSolved, setSolved] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const {w, h} = useSize(stageRef);
  const Way = WAYS_OUT[trouble];

  return (
    <div style={{...WEATHER[trouble], ...theme}} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <SkerryMark />
                Skerry
              </div>
              <div {...stylex.props(s.switcher)}>
                <SegmentedControl
                  label="Error page"
                  value={trouble}
                  onChange={value => {
                    setTrouble(value as Trouble);
                    setSolved(false);
                  }}>
                  {TROUBLES.map(item => (
                    <SegmentedControlItem key={item.id} value={item.id} label={item.label} />
                  ))}
                </SegmentedControl>
              </div>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main ref={stageRef as RefObject<HTMLElement | null>} {...stylex.props(s.stage)}>
              {w > 0 && <Scene trouble={trouble} isSolved={isSolved} w={w} h={h} />}
              <div {...stylex.props(s.words)}>
                <Way key={trouble} isSolved={isSolved} onSolve={() => setSolved(true)} onReset={() => setSolved(false)} />
              </div>
              <div {...stylex.props(s.phoneLine)}>
                <div {...stylex.props(s.phoneIn)}>Call the harbor office on 01856 555 0142</div>
              </div>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};