var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * AI Assistant Landing — the home page for Murmur, a work assistant that reads
 * your mail, docs, and calendar and brings back one finished thing.
 *
 * Frame: LayoutHeader (mark, links, start) | LayoutContent, one scrolling
 * page: the sky, a source switchboard, one working day, a time estimate,
 * questions, footer.
 *
 * The hero is a flock of starlings in front of a low sun. Pick one of four
 * requests and the flock gathers into the thing you asked for, then the
 * finished work appears under it. The flock parts around the pointer. The
 * footer wordmark is the same flock.
 *
 * Responsive contract:
 * - >=960px: requests on the left, flock on the right, sky is 800px tall.
 * - 641-959px: columns stack, flock sits between headline and requests.
 * - <=640px: smaller flock, fewer birds, single column throughout.
 *
 * Container policy: the finished work is a card because it is an object you
 * send. Everything else is open rows.
 *
 * Fixture policy: fixed requests and answers. Bird positions come from a hash
 * of their index. The flock holds still when reduced motion is on.
 */

import {useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ArrowUpRightIcon, CheckIcon, MenuIcon} from 'lucide-react';

// ============= FIXTURES =============

type ShapeId = 'letter' | 'page' | 'week' | 'chart';

interface Request {
  id: ShapeId;
  ask: string;
  title: string;
  from: string;
  body: string[];
  action: string;
  done: string;
}

const REQUESTS: Request[] = [
  {id: 'letter', ask: 'Answer Dana about the renewal', title: 'Reply to Dana Whitlock', from: 'Read 6 emails and the signed contract', body: ['Hi Dana, yes, the price holds until March 31.', 'Seats stay at 40. I attached the renewal for you to sign.'], action: 'Send', done: 'Sent to Dana'},
  {id: 'page', ask: 'Sum up last week in support', title: 'Support, week of July 6', from: 'Read 214 tickets', body: ['Refund questions doubled after Tuesday’s email.', 'Most asked the same thing: does a refund reset the trial?'], action: 'Save to Docs', done: 'Saved to Docs'},
  {id: 'week', ask: 'Find two free hours for the plan', title: 'Planning, Thursday 1 to 3 pm', from: 'Checked 5 calendars', body: ['Everyone is free. Lena’s 2 pm can move to Friday.', 'Room 4B is open and has the big screen.'], action: 'Book it', done: 'Booked for Thursday'},
  {id: 'chart', ask: 'Show me sign-ups since the launch', title: 'Sign-ups, first five weeks', from: 'Read the growth sheet', body: ['Up from 180 to 610 a week since launch.', 'Week four dipped: the form was down for a day.'], action: 'Share', done: 'Shared with the team'},
];

type SourceId = 'mail' | 'docs' | 'calendar' | 'chat';
const SOURCES: {id: SourceId; name: string; note: string}[] = [
  {id: 'mail', name: 'Mail', note: 'Your inbox, not your drafts'},
  {id: 'docs', name: 'Docs', note: 'Files you can already open'},
  {id: 'calendar', name: 'Calendar', note: 'Yours and the ones shared with you'},
  {id: 'chat', name: 'Chat', note: 'Channels you are in'},
];
const BRIEF: {source: SourceId; text: string}[] = [
  {source: 'calendar', text: 'You meet Harbor Foods at 10:30 with Dana and Luis.'},
  {source: 'mail', text: 'Dana asked on Monday if the price will hold. You have not answered.'},
  {source: 'docs', text: 'Their contract ends March 31 and covers 40 seats.'},
  {source: 'chat', text: 'Luis told the team they want to add the Leeds office.'},
];

const DAY = [
  {at: '7:50', text: 'Your morning note is ready: three things need you, eleven do not.'},
  {at: '10:12', text: 'It reads the thread you were added to and tells you where you come in.'},
  {at: '11:35', text: 'Notes from the Harbor Foods call are written, with two tasks for you.'},
  {at: '2:20', text: 'It drafts the renewal email. You change one line and send it.'},
  {at: '5:05', text: 'Tomorrow’s 9 am clashes with school drop-off, so it asks to move it.'},
];

const QUESTIONS = [
  {id: 'send', q: 'Will it send things without asking me?', a: 'No. It drafts, and you press the button. You can let it book rooms and move your own meetings alone if you turn that on.'},
  {id: 'train', q: 'Do you train on our work?', a: 'No. Your mail, files, and messages are used to answer you and nothing else.'},
  {id: 'wrong', q: 'What if it gets something wrong?', a: 'Every line links to where it came from, so you can check it in one click. Tell it what was off and it fixes the draft.'},
  {id: 'leave', q: 'What happens to our data if we leave?', a: 'We delete it within 30 days and send you a note when it is gone.'},
];

const FOOT_LINKS = ['Security', 'Prices', 'Help', 'Jobs', 'Privacy', 'Terms'];
const PRICE = 18;

// ============= STYLES =============

const theme = {
  '--color-accent': 'light-dark(#17324A, #BCD8EE)',
  '--color-text-accent': 'light-dark(#1B4668, #BCD8EE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0B1A28)',
  '--color-accent-muted': 'light-dark(rgba(23, 50, 74, 0.1), rgba(188, 216, 238, 0.14))',
  '--color-background-body': 'light-dark(#F0F4F7, #0A1018)',
  '--color-background-surface': 'light-dark(#F0F4F7, #0A1018)',
  '--color-background-card': 'light-dark(#FFFFFF, #162130)',
  '--color-text-primary': 'light-dark(#101C27, #E8EFF6)',
  '--color-text-secondary': 'light-dark(#4C5D6B, #A2B2C1)',
  '--mm-sky': 'light-dark(#C9DAE5, #101B2A)',
  '--mm-sun': 'light-dark(#F4683F, #D9532D)',
  '--mm-bird': 'light-dark(#101C27, #EAF1F8)',
} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(14px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {maxWidth: 1248, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 18}},
  top: {backgroundColor: 'var(--mm-sky)'},
  header: {display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 1184, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 8, fontSize: 20, fontWeight: 550, letterSpacing: '-0.03em', marginInlineEnd: 'auto'},
  links: {display: {default: 'flex', [PHONE]: 'none'}, gap: 2, marginInlineEnd: 12},

  // ---- sky ----
  sky: {position: 'relative', overflow: 'hidden', backgroundColor: 'var(--mm-sky)'},
  canvas: {position: 'absolute', inset: 0, width: '100%', height: '100%', color: 'var(--mm-bird)', pointerEvents: 'none', zIndex: 1},
  hero: {
    display: 'grid',
    gridTemplateColumns: {default: '500px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'},
    gridTemplateAreas: {default: '"words stage" "asks stage"', [STACK]: '"words" "stage" "asks"'},
    gridTemplateRows: {default: 'auto 1fr', [STACK]: 'auto'},
    columnGap: 40,
    minHeight: {default: 780, [STACK]: 0},
    paddingBlockStart: {default: 52, [PHONE]: 20},
    paddingBlockEnd: {default: 48, [PHONE]: 28},
  },
  words: {gridArea: 'words', position: 'relative', zIndex: 2},
  headline: {margin: 0, color: 'inherit', fontSize: {default: 78, [STACK]: 64, [PHONE]: 46}, lineHeight: {default: '78px', [STACK]: '64px', [PHONE]: '47px'}, fontWeight: 450, letterSpacing: '-0.052em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: {default: 20, [PHONE]: 14}, fontSize: {default: 18, [PHONE]: 17}, lineHeight: '27px', color: 'inherit', opacity: 0.82, maxWidth: 430, textWrap: 'pretty'},
  asks: {gridArea: 'asks', position: 'relative', zIndex: 2, alignSelf: 'end', marginBlockStart: {default: 40, [STACK]: 0}},
  ask: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 54,
    paddingInline: 0,
    borderWidth: 0,
    borderBlockStartWidth: 1,
    borderStyle: 'solid',
    borderColor: 'color-mix(in srgb, currentColor 22%, transparent)',
    backgroundColor: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: {default: 19, [PHONE]: 17},
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  askText: {flexGrow: 1, transitionProperty: 'transform', transitionDuration: {default: '220ms', [REDUCED]: '0ms'}, transform: {default: 'none', ':is(button:hover > *)': 'translateX(6px)'}},
  askOn: {fontWeight: 650},
  askIcon: {display: 'flex', width: 20, justifyContent: 'center'},

  stage: {gridArea: 'stage', position: 'relative', minHeight: {default: 0, [STACK]: 420, [PHONE]: 290}},
  sun: {position: 'absolute', insetInlineStart: '50%', insetBlockStart: {default: 316, [STACK]: 210, [PHONE]: 146}, width: {default: 400, [STACK]: 320, [PHONE]: 222}, aspectRatio: '1', borderRadius: '50%', backgroundColor: 'var(--mm-sun)', transform: 'translate(-50%, -50%)'},
  result: {
    position: {default: 'absolute', [STACK]: 'relative'},
    zIndex: 2,
    insetInline: {default: 0, [STACK]: 'auto'},
    insetBlockEnd: {default: 0, [STACK]: 'auto'},
    marginInline: 'auto',
    marginBlockEnd: {default: 0, [STACK]: 24},
    width: '100%',
    maxWidth: {default: 440, [STACK]: 'none'},
    padding: 20,
    borderRadius: 18,
    backgroundColor: 'var(--color-background-card)',
    boxShadow: 'var(--shadow-med)',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '420ms',
    animationTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
  },
  resultTitle: {fontSize: 18, fontWeight: 650, letterSpacing: '-0.015em'},
  resultFrom: {fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  resultLine: {margin: 0, marginBlockStart: 10, color: 'inherit', fontSize: 16, lineHeight: '23px', textWrap: 'pretty'},
  resultFoot: {display: 'flex', alignItems: 'center', gap: 8, marginBlockStart: 16, minHeight: 36, fontWeight: 600},

  // ---- shared ----
  section: {paddingBlockStart: {default: 128, [PHONE]: 84}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 52, [PHONE]: 36}, lineHeight: {default: '54px', [PHONE]: '38px'}, fontWeight: 450, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 700},
  sub: {margin: 0, marginBlockStart: 14, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', maxWidth: 480, textWrap: 'pretty'},

  // ---- sources ----
  sources: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 6fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 40, alignItems: 'start'},
  switches: {marginBlockStart: 28},
  source: {paddingBlock: 14, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  brief: {padding: {default: 36, [PHONE]: 22}, borderRadius: 24, backgroundColor: 'var(--mm-sky)', minHeight: {default: 408, [PHONE]: 0}},
  briefTitle: {fontSize: 15, opacity: 0.8},
  briefLine: {margin: 0, marginBlockStart: 14, color: 'inherit', fontSize: {default: 25, [PHONE]: 20}, lineHeight: {default: '32px', [PHONE]: '27px'}, letterSpacing: '-0.02em', textWrap: 'pretty', transitionProperty: 'opacity', transitionDuration: {default: '240ms', [REDUCED]: '0ms'}},
  briefOff: {opacity: 0.72, fontSize: 16, lineHeight: '24px', letterSpacing: 0},

  // ---- day ----
  day: {margin: 0, marginBlockStart: 40, padding: 0, listStyle: 'none'},
  hour: {display: 'grid', gridTemplateColumns: {default: '260px minmax(0, 1fr)', [PHONE]: '84px minmax(0, 1fr)'}, alignItems: 'baseline', paddingBlock: {default: 18, [PHONE]: 14}, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  clock: {fontSize: {default: 56, [PHONE]: 28}, lineHeight: 1, fontWeight: 350, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'},
  hourText: {fontSize: {default: 21, [PHONE]: 17}, lineHeight: {default: '30px', [PHONE]: '25px'}, letterSpacing: '-0.012em', maxWidth: 740, textWrap: 'pretty'},

  // ---- time ----
  time: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 6fr) minmax(0, 5fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 96, rowGap: 40, alignItems: 'center'},
  hours: {display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 18, marginBlockStart: 24},
  hoursBig: {fontSize: {default: 184, [PHONE]: 124}, lineHeight: 0.9, fontWeight: 350, letterSpacing: '-0.07em', fontVariantNumeric: 'tabular-nums', color: 'var(--mm-sun)'},
  hoursUnit: {fontSize: 22, lineHeight: '30px'},
  dial: {marginBlockEnd: 22},
  dialHead: {display: 'flex', justifyContent: 'space-between', gap: 12, marginBlockEnd: 2},
  dialValue: {fontWeight: 650, fontVariantNumeric: 'tabular-nums'},
  bill: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', paddingBlockStart: 20, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--color-border)'},
  billBig: {fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums'},
  quiet: {color: 'var(--color-text-secondary)'},
  small: {fontSize: 14, lineHeight: '20px'},

  faq: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 5fr) minmax(0, 7fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 64, rowGap: 24},
  question: {display: 'block', paddingBlock: 8, fontSize: 18, fontWeight: 550, textAlign: 'start'},
  answer: {margin: 0, paddingBlockEnd: 12, fontSize: 16, lineHeight: '25px', color: 'var(--color-text-secondary)', maxWidth: 600, textWrap: 'pretty'},

  // ---- footer ----
  footer: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 128, [PHONE]: 84}, backgroundColor: 'var(--mm-sky)'},
  footIn: {position: 'relative', zIndex: 2, display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) 420px', [STACK]: 'minmax(0, 1fr)'}, gap: 24, alignItems: 'end', paddingBlockStart: {default: 72, [PHONE]: 48}},
  form: {display: 'flex', alignItems: 'flex-start', gap: 8},
  grow: {flexGrow: 1, minWidth: 0},
  cta: {height: 44, paddingInline: 18, fontSize: 16, flexShrink: 0},
  word: {position: 'relative', height: {default: 330, [PHONE]: 150}},
  legal: {position: 'relative', zIndex: 2, display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 4, paddingBlockEnd: 32},
  legalLink: {color: 'inherit', textDecorationLine: {default: 'none', ':hover': 'underline'}, textUnderlineOffset: 3, paddingBlock: 4},
});

// ============= FLOCK =============

/** A steady number between 0 and 1 for each index. */
function hash(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

type FlockShape = ShapeId | 'word' | null;

function drawShape(ctx: CanvasRenderingContext2D, shape: FlockShape, w: number, h: number) {
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const line = (...points: number[]) => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  };
  const box = (x: number, y: number, bw: number, bh: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, r);
    ctx.stroke();
  };
  if (shape === 'letter') {
    box(16, 46, 208, 148, 14);
    line(22, 58, 120, 132, 218, 58);
  } else if (shape === 'page') {
    line(148, 18, 52, 18, 52, 222, 188, 222, 188, 58, 148, 18);
    line(80, 92, 160, 92);
    line(80, 128, 160, 128);
    line(80, 164, 128, 164);
  } else if (shape === 'week') {
    box(22, 40, 196, 176, 16);
    line(28, 88, 212, 88);
    line(76, 20, 76, 56);
    line(164, 20, 164, 56);
    ctx.fillRect(122, 118, 62, 62);
  } else if (shape === 'chart') {
    line(20, 220, 220, 220);
    [[34, 48], [73, 78], [112, 112], [151, 92], [190, 170]].forEach(([x, bar]) => ctx.fillRect(x - 6, 206 - bar, 26, bar));
  } else {
    ctx.font = \`600 \${h * 0.86}px Figtree, system-ui, sans-serif\`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('murmur', w / 2, h * 0.44);
  }
}

/** Evenly picks \`count\` points from the painted part of a shape, centred on 0,0. */
function pointsOf(shape: FlockShape, count: number): {x: number; y: number}[] {
  const w = shape === 'word' ? 900 : 240;
  const h = shape === 'word' ? 260 : 240;
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const ctx = sheet.getContext('2d', {willReadFrequently: true});
  if (!ctx) return [];
  drawShape(ctx, shape, w, h);
  const {data} = ctx.getImageData(0, 0, w, h);
  const inked: number[] = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 120) inked.push(i);
  if (inked.length === 0) return [];
  return Array.from({length: count}, (_, i) => {
    const at = inked[Math.floor(((i * 0.61803398875) % 1) * inked.length)];
    return {x: (at % w) + hash(i, 8) - w / 2, y: Math.floor(at / w) + hash(i, 9) - h / 2};
  });
}

interface FlockProps {
  shape: FlockShape;
  /** Box the flock gathers in. Its own box when left out. */
  stageRef: RefObject<HTMLElement | null>;
  /** Shape size on screen, in px, for its longer side. */
  size: number;
  count: number;
  /** Vertical centre inside the stage, in px. */
  centerY: number;
  spread: number;
}

function Flock({shape, stageRef, size, count, centerY, spread}: FlockProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const shapeRef = useRef(shape);
  shapeRef.current = shape;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const host = canvas?.parentElement;
    if (!canvas || !ctx || !host) return;

    const x = new Float32Array(count);
    const y = new Float32Array(count);
    const heading = new Float32Array(count);
    const cache = new Map<FlockShape, {x: number; y: number}[]>();
    const mouse = {x: -999, y: -999};
    let isPlaced = false;
    let isSeen = true;
    let frame = 0;

    const draw = (time: number) => {
      const t = time / 1000;
      const rect = canvas.getBoundingClientRect();
      const stage = (stageRef.current ?? host).getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(rect.width * ratio);
      const h = Math.round(rect.height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const cx = stage.left - rect.left + stage.width / 2;
      const cy = stage.top - rect.top + centerY;
      const now = shapeRef.current;
      let targets = now == null ? undefined : cache.get(now);
      if (now != null && !targets) {
        targets = pointsOf(now, count);
        cache.set(now, targets);
      }
      const unit = size / (now === 'word' ? 900 : 240);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineCap = 'round';

      for (let layer = 0; layer < 3; layer++) {
        ctx.beginPath();
        for (let i = layer; i < count; i += 3) {
          const a = hash(i, 1);
          const b = hash(i, 2);
          let tx: number;
          let ty: number;
          if (targets && targets.length > 0) {
            tx = cx + targets[i].x * unit;
            ty = cy + targets[i].y * unit;
          } else {
            // A ribbon that folds over itself, thick where it turns.
            const u = (a + t * 0.012 * (0.6 + b)) % 1;
            const k = (u - 0.5) * 2;
            const v = (hash(i, 3) + hash(i, 4) + hash(i, 5)) / 1.5 - 1;
            const bend = Math.sin(k * 2.6 + t * 0.42) * 0.34 + Math.sin(k * 5.1 - t * 0.31) * 0.1;
            const thick = Math.pow(Math.max(0, 1 - k * k), 0.8) * (0.32 + 0.2 * Math.sin(k * 3.4 - t * 0.55 + 1));
            tx = cx + spread * (k * 0.98 + v * 0.1 * Math.cos(k * 3 + t * 0.3));
            ty = cy + spread * (bend + v * thick - k * 0.16);
          }
          const dx = tx - mouse.x;
          const dy = ty - mouse.y;
          const gap = Math.hypot(dx, dy);
          if (gap < 84) {
            const push = (84 - gap) * 0.85;
            tx += (dx / (gap || 1)) * push;
            ty += (dy / (gap || 1)) * push;
          }
          if (!isPlaced) {
            x[i] = tx;
            y[i] = ty;
          }
          const ease = 0.035 + b * 0.055;
          const vx = (tx - x[i]) * ease;
          const vy = (ty - y[i]) * ease;
          // Turning while they travel keeps the flight from looking like a slide.
          const swirl = Math.min(1.6, Math.hypot(vx, vy) * 0.35);
          x[i] += vx - vy * swirl * 0.5;
          y[i] += vy + vx * swirl * 0.5;
          if (Math.hypot(vx, vy) > 0.25) heading[i] = Math.atan2(vy, vx);
          const span = (now === 'word' ? 2.6 : 2.1) + layer * 0.85;
          const flap = Math.sin(t * (7 + b * 5) + a * 40) * span * 0.55;
          const lean = Math.sin(heading[i]) * 0.5;
          ctx.moveTo(x[i] - span, y[i] - flap - lean * span);
          ctx.lineTo(x[i], y[i]);
          ctx.lineTo(x[i] + span, y[i] - flap + lean * span);
        }
        ctx.globalAlpha = 0.55 + layer * 0.2;
        ctx.lineWidth = 0.9 + layer * 0.35;
        ctx.stroke();
      }
      isPlaced = true;
      if (isSeen && !isStill) frame = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const move = (event: globalThis.PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = event.clientX - rect.left;
      mouse.y = event.clientY - rect.top;
    };
    const leave = () => {
      mouse.x = -999;
      mouse.y = -999;
    };
    const watch = new IntersectionObserver(([entry]) => {
      isSeen = entry.isIntersecting;
      if (isSeen) start();
    });
    // The wordmark is drawn with the web font, so wait for it once.
    void document.fonts?.ready.then(() => {
      cache.clear();
      if (isStill) {
        isPlaced = false;
        start();
      }
    });
    const resize = new ResizeObserver(() => {
      if (isStill) isPlaced = false;
      start();
    });
    watch.observe(canvas);
    resize.observe(canvas);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      resize.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    };
  }, [count, size, centerY, spread, isStill, stageRef, isStill ? shape : null]);

  return <canvas ref={ref} aria-hidden {...stylex.props(s.canvas)} />;
}

// ============= PIECES =============

function MurmurMark() {
  return (
    <svg width="30" height="20" viewBox="0 0 30 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 9c3-3 5-2 7 1 2-3 4-4 7-1" />
      <path d="M17 4c2-2 3.5-1.5 5 .7C23.5 2.5 25 2 27 4" strokeWidth="1.8" />
      <path d="M17 16c1.5-1.5 2.8-1.2 4 .5 1.2-1.7 2.5-2 4-.5" strokeWidth="1.5" />
    </svg>
  );
}

function Hero() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const isStack = useMediaQuery('(max-width: 959px)');
  const stageRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<ShapeId | null>(null);
  const [isReady, setReady] = useState(false);
  const [sent, setSent] = useState<ShapeId[]>([]);
  const request = REQUESTS.find(item => item.id === picked);

  useEffect(() => {
    if (picked == null) return;
    const timer = setTimeout(() => setReady(true), 1500);
    return () => clearTimeout(timer);
  }, [picked]);

  const result = request && isReady && (
    <div key={request.id} role="status" {...stylex.props(s.result)}>
      <div {...stylex.props(s.resultTitle)}>{request.title}</div>
      <div {...stylex.props(s.resultFrom)}>{request.from}</div>
      {request.body.map(line => (
        <p key={line} {...stylex.props(s.resultLine)}>
          {line}
        </p>
      ))}
      <div {...stylex.props(s.resultFoot)}>
        {sent.includes(request.id) ? (
          <>
            <Icon icon={CheckIcon} size="sm" color="accent" />
            {request.done}
          </>
        ) : (
          <Button size="lg" variant="primary" label={request.action} onClick={() => setSent(now => [...now, request.id])} />
        )}
        <Button
          size="lg"
          variant="ghost"
          label="Let the flock go"
          onClick={() => {
            setPicked(null);
            setReady(false);
          }}
        />
      </div>
    </div>
  );

  return (
    <section aria-label="Try Murmur" {...stylex.props(s.sky)}>
      <div {...stylex.props(s.wrap, s.hero)}>
        <div {...stylex.props(s.words)}>
          <h1 {...stylex.props(s.headline)}>Murmur gathers the loose ends</h1>
          <p {...stylex.props(s.lede)}>Ask for a reply, a summary, or a plan. It reads your mail, docs, and calendar and brings back the finished thing.</p>
        </div>
        <div ref={stageRef} {...stylex.props(s.stage)}>
          <div {...stylex.props(s.sun)} />
          {!isStack && result}
        </div>
        <div {...stylex.props(s.asks)}>
          {isStack && result}
          {REQUESTS.map(item => {
            const isOn = item.id === picked;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isOn}
                onClick={() => {
                  if (isOn) return;
                  setPicked(item.id);
                  setReady(false);
                }}
                {...stylex.props(s.ask, isOn && s.askOn)}>
                <span {...stylex.props(s.askText)}>{item.ask}</span>
                <span {...stylex.props(s.askIcon)}>{isOn ? isReady ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : <Spinner size="sm" /> : <Icon icon={ArrowUpRightIcon} size="sm" color="inherit" />}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Flock shape={picked} stageRef={stageRef} size={isPhone ? 164 : isStack ? 230 : 280} count={isPhone ? 1300 : 2700} centerY={isPhone ? 146 : isStack ? 210 : 316} spread={isPhone ? 178 : isStack ? 280 : 350} />
    </section>
  );
}

function Sources() {
  const [on, setOn] = useState<Record<SourceId, boolean>>({mail: true, docs: true, calendar: true, chat: false});
  return (
    <div {...stylex.props(s.sources)}>
      <div>
        <h2 {...stylex.props(s.h2)}>It reads what you let it read</h2>
        <p {...stylex.props(s.sub)}>Turn a source off and Murmur loses it, right then. Try it on this morning note.</p>
        <div {...stylex.props(s.switches)}>
          {SOURCES.map(source => (
            <div key={source.id} {...stylex.props(s.source)}>
              <Switch label={source.name} description={source.note} labelPosition="start" labelSpacing="spread" width="100%" value={on[source.id]} onChange={value => setOn(now => ({...now, [source.id]: value}))} />
            </div>
          ))}
        </div>
      </div>
      <div aria-live="polite" {...stylex.props(s.brief)}>
        <div {...stylex.props(s.briefTitle)}>Before your 10:30</div>
        {BRIEF.map(line => {
          const isOff = !on[line.source];
          return (
            <p key={line.source} {...stylex.props(s.briefLine, isOff && s.briefOff)}>
              {isOff ? \`\${SOURCES.find(source => source.id === line.source)?.name} is off, so something may be missing here.\` : line.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}

function TimeBack() {
  const [emails, setEmails] = useState(60);
  const [meetings, setMeetings] = useState(14);
  const [people, setPeople] = useState(8);
  // 40 seconds saved on each email, five working days; 12 minutes on each meeting.
  const hours = (emails * 5 * 40) / 3600 + (meetings * 12) / 60;
  return (
    <div {...stylex.props(s.time)}>
      <div>
        <h2 {...stylex.props(s.h2)}>What a week gives back</h2>
        <div aria-live="polite" {...stylex.props(s.hours)}>
          <span {...stylex.props(s.hoursBig)}>{hours.toFixed(1)}</span>
          <span {...stylex.props(s.hoursUnit)}>hours a week, each</span>
        </div>
        <p {...stylex.props(s.sub)}>Counted as 40 seconds for an email and 12 minutes for the notes after a meeting.</p>
      </div>
      <div>
        <div {...stylex.props(s.dial)}>
          <div {...stylex.props(s.dialHead)}>
            <span>Emails a day</span>
            <span {...stylex.props(s.dialValue)}>{emails}</span>
          </div>
          <Slider label="Emails a day" isLabelHidden valueDisplay="none" min={10} max={150} step={5} value={emails} onChange={setEmails} />
        </div>
        <div {...stylex.props(s.dial)}>
          <div {...stylex.props(s.dialHead)}>
            <span>Meetings a week</span>
            <span {...stylex.props(s.dialValue)}>{meetings}</span>
          </div>
          <Slider label="Meetings a week" isLabelHidden valueDisplay="none" min={0} max={35} value={meetings} onChange={setMeetings} />
        </div>
        <div {...stylex.props(s.dial)}>
          <div {...stylex.props(s.dialHead)}>
            <span>People on your team</span>
            <span {...stylex.props(s.dialValue)}>{people}</span>
          </div>
          <Slider label="People on your team" isLabelHidden valueDisplay="none" min={1} max={50} value={people} onChange={setPeople} />
        </div>
        <div {...stylex.props(s.bill)}>
          <div>
            <div {...stylex.props(s.billBig)}>\${(people * PRICE).toLocaleString('en-US')} a month</div>
            <div {...stylex.props(s.quiet, s.small)}>\${PRICE} for each person. Free for the first 30 days.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Start({inputRef}: {inputRef: RefObject<HTMLInputElement | null>}) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSent, setSent] = useState(false);
  if (isSent) {
    return (
      <div role="status" {...stylex.props(s.resultFoot)}>
        <Icon icon={CheckIcon} size="sm" color="accent" />
        We sent a link to {email.trim()}
      </div>
    );
  }
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        if (/^\\S+@\\S+\\.\\S+$/.test(email.trim())) setSent(true);
        else setError(email.trim() === '' ? 'Enter your work email' : 'That address is missing something');
      }}
      {...stylex.props(s.form)}>
      <div {...stylex.props(s.grow)}>
        <TextInput
          ref={inputRef}
          type="email"
          label="Work email"
          isLabelHidden
          placeholder="you@company.com"
          value={email}
          onChange={value => {
            setEmail(value);
            setError('');
          }}
          status={error ? {type: 'error', message: error} : undefined}
          controlStyle={{height: 44, backgroundColor: 'var(--color-background-card)'}}
          width="100%"
        />
      </div>
      <Button type="submit" variant="primary" label="Start free" xstyle={s.cta} />
    </form>
  );
}

// ============= PAGE =============

export default function AiAssistantLanding() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const sourcesRef = useRef<HTMLElement>(null);
  const timeRef = useRef<HTMLElement>(null);
  const askRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const go = (ref: RefObject<HTMLElement | null>) => ref.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const links = [
    {label: 'What it reads', onClick: () => go(sourcesRef)},
    {label: 'Price', onClick: () => go(timeRef)},
    {label: 'Questions', onClick: () => go(askRef)},
  ];
  const start = () => {
    emailRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    emailRef.current?.focus({preventScroll: true});
  };

  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader xstyle={s.top}>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <MurmurMark />
                murmur
              </div>
              <nav aria-label="Main" {...stylex.props(s.links)}>
                {links.map(link => (
                  <Button key={link.label} variant="ghost" label={link.label} onClick={link.onClick} />
                ))}
              </nav>
              <Button variant="primary" label="Start free" onClick={start} />
              {isPhone && <DropdownMenu hasChevron={false} button={{label: 'Menu', isIconOnly: true, variant: 'ghost', icon: <Icon icon={MenuIcon} size="md" color="inherit" />}} items={links} />}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <Hero />
              <section ref={sourcesRef} {...stylex.props(s.wrap, s.section)}>
                <Sources />
              </section>
              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>One Tuesday with Murmur</h2>
                <ol {...stylex.props(s.day)}>
                  {DAY.map(({at, text}) => (
                    <li key={at} {...stylex.props(s.hour)}>
                      <span {...stylex.props(s.clock)}>{at}</span>
                      <span {...stylex.props(s.hourText)}>{text}</span>
                    </li>
                  ))}
                </ol>
              </section>
              <section ref={timeRef} {...stylex.props(s.wrap, s.section)}>
                <TimeBack />
              </section>
              <section ref={askRef} {...stylex.props(s.wrap, s.section, s.faq)}>
                <h2 {...stylex.props(s.h2)}>Before you let it in</h2>
                <CollapsibleGroup type="multiple" defaultValue={['send']} hasDividers density="spacious">
                  {QUESTIONS.map(({id, q, a}) => (
                    <Collapsible key={id} value={id} trigger={<span {...stylex.props(s.question)}>{q}</span>}>
                      <p {...stylex.props(s.answer)}>{a}</p>
                    </Collapsible>
                  ))}
                </CollapsibleGroup>
              </section>
            </main>
            <footer {...stylex.props(s.footer)}>
              <div {...stylex.props(s.wrap, s.footIn)}>
                <h2 {...stylex.props(s.h2)}>Hand it something small today</h2>
                <Start inputRef={emailRef} />
              </div>
              <div ref={wordRef} role="img" aria-label="Murmur, written by the flock" {...stylex.props(s.word)} />
              <nav aria-label="Footer" {...stylex.props(s.wrap, s.legal)}>
                {FOOT_LINKS.map(link => (
                  <a key={link} href="#ai-assistant-landing" {...stylex.props(s.legalLink)}>
                    {link}
                  </a>
                ))}
              </nav>
              <Flock shape="word" stageRef={wordRef} size={isPhone ? 350 : 1120} count={isPhone ? 1800 : 5200} centerY={isPhone ? 82 : 180} spread={300} />
            </footer>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};