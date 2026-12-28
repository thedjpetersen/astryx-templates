var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Feature Section Showcase — the features of Limelight, which runs theater
 * lights from a laptop. The preview in every section is a lit stage.
 *
 * Frame: LayoutHeader (mark, start) | LayoutContent, one scrolling page: the
 * stage with a cue list, four features beside one shared preview, the
 * lighting plan beside the stage it describes, a closing spotlight, footer.
 *
 * One Stage component draws every preview from the same data: six lamps with a
 * gel, a level, and an aim. Cues, sliders, the plan, and the phone remote all
 * write that data, and the lights fade to the new look over the cue's time.
 *
 * Responsive contract:
 * - >=1000px: words left, stage right, in every section.
 * - <1000px: the stage sits under the words; the feature preview moves above
 *   the feature list so it stays in view while you use a control.
 * - <=640px: the stage crops to its middle four lamps.
 *
 * Container policy: stages are the only panels. They stay dark in both
 * schemes because a theater is dark; everything around them follows the theme.
 *
 * Fixture policy: fixed cues, gels, and lamps. Lights move only after a press
 * or a drag. No clocks, randomness, or network art.
 */

import {useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {CheckIcon} from 'lucide-react';

// ============= FIXTURES =============

type Rgb = [number, number, number];
interface Lamp {
  gel: Rgb;
  /** 0 to 1. */
  level: number;
  /** Where the beam lands, in stage units from 0 to 1000. */
  aim: number;
}
interface Look {
  lamps: Lamp[];
  wall: Rgb;
  moon: number;
}

const GELS: {name: string; rgb: Rgb}[] = [
  {name: 'Straw', rgb: [255, 206, 112]},
  {name: 'Flame', rgb: [255, 92, 48]},
  {name: 'Rose', rgb: [255, 96, 158]},
  {name: 'Congo blue', rgb: [92, 66, 255]},
  {name: 'Steel', rgb: [122, 190, 255]},
  {name: 'Moss', rgb: [98, 214, 128]},
  {name: 'Clear', rgb: [255, 246, 226]},
];
const [STRAW, FLAME, ROSE, CONGO, STEEL, MOSS, CLEAR] = GELS.map(gel => gel.rgb);

/** Where each lamp hangs. */
const LAMP_X = [110, 266, 422, 578, 734, 890];

const look = (gels: Rgb[], levels: number[], aims: number[], wall: Rgb, moon: number): Look => ({
  lamps: gels.map((gel, i) => ({gel, level: levels[i], aim: aims[i]})),
  wall,
  moon,
});

interface Cue {
  id: number;
  name: string;
  seconds: number;
  look: Look;
}
const CUES: Cue[] = [
  {id: 1, name: 'Late afternoon', seconds: 3, look: look([STRAW, STRAW, CLEAR, STRAW, FLAME, FLAME], [0.8, 0.7, 0.9, 0.6, 0.75, 0.8], [270, 380, 500, 610, 640, 760], [196, 92, 44], 0)},
  {id: 2, name: 'The argument', seconds: 1, look: look([FLAME, ROSE, FLAME, CONGO, ROSE, FLAME], [1, 0.75, 0.95, 0.8, 0.85, 1], [420, 210, 560, 460, 830, 600], [120, 16, 48], 0)},
  {id: 3, name: 'Moonrise', seconds: 5, look: look([CONGO, STEEL, CONGO, STEEL, STEEL, CONGO], [0.9, 0.55, 0.7, 0.95, 0.5, 0.85], [180, 330, 470, 500, 700, 850], [30, 36, 130], 1)},
  {id: 4, name: 'Alone', seconds: 4, look: look([STEEL, STEEL, CLEAR, STEEL, STEEL, STEEL], [0, 0, 1, 0, 0, 0], [500, 500, 500, 500, 500, 500], [10, 12, 26], 0)},
  {id: 5, name: 'Curtain call', seconds: 2, look: look([ROSE, STRAW, STEEL, MOSS, STRAW, CONGO], [1, 0.95, 0.95, 0.95, 0.95, 1], [760, 300, 640, 360, 560, 240], [70, 30, 120], 0)},
];

type FeatureId = 'paint' | 'fade' | 'follow' | 'remote';
const FEATURES: {id: FeatureId; title: string; text: string}[] = [
  {id: 'paint', title: 'Paint with real gels', text: 'Pick a lamp, then a color. The colors match the gel books on your shelf, so what you see here is what lands on the actors.'},
  {id: 'fade', title: 'Fade as slowly as you like', text: 'Every cue has its own time. A tenth of a second for a door slam, two minutes for a sunrise.'},
  {id: 'follow', title: 'Keep the light on whoever moves', text: 'Drag the actor across the stage. Two lamps swing after them, so nobody has to sit on a ladder.'},
  {id: 'remote', title: 'Run it from row F', text: 'Your phone shows the next cue and one big button. Sit where the audience sits and see what they see.'},
];

const PLANS = [
  {name: 'One show', price: 'Free', text: 'Up to 24 lamps, for as long as it runs'},
  {name: 'A season', price: '$18 a month', text: 'Any number of lamps and shows'},
  {name: 'A school', price: '$90 a year', text: 'Every class, with a log-in for each student'},
];

// ============= STYLES =============

const NIGHT = '#08070D';

const theme = {
  '--color-background-body': 'light-dark(#F5F4F9, #0F0E15)',
  '--color-background-surface': 'light-dark(#F5F4F9, #0F0E15)',
  '--color-accent': 'light-dark(#3A22C9, #B9ABFF)',
  '--color-text-accent': 'light-dark(#3A22C9, #B9ABFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #130B4A)',
  '--color-text-primary': 'light-dark(#14111F, #F1EFF8)',
  '--color-text-secondary': 'light-dark(#5D586E, #A9A4BA)',
  '--li-paper': 'light-dark(#E7E4F3, #1A1826)',
  '--li-line': 'light-dark(rgba(20, 17, 31, 0.16), rgba(241, 239, 248, 0.14))',
} as CSSProperties;
const inTheDark = {colorScheme: 'dark', '--color-text-primary': '#FFFFFF', '--color-text-secondary': '#B8B3C9', '--color-accent': '#FFFFFF', '--color-on-accent': '#14111F'} as CSSProperties;

const PHONE = '@media (max-width: 640px)';
const STACK = '@media (max-width: 999px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const s = stylex.create({
  root: {height: '100dvh', width: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)', fontSize: 16, lineHeight: '24px'},
  wrap: {boxSizing: 'border-box', width: '100%', maxWidth: 1312, marginInline: 'auto', paddingInline: {default: 32, [PHONE]: 16}},
  header: {display: 'flex', alignItems: 'center', gap: 12, width: '100%', maxWidth: 1248, marginInline: 'auto'},
  brand: {display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, fontWeight: 760, letterSpacing: '-0.035em', marginInlineEnd: 'auto'},
  tall: {height: 46, paddingInline: 20, fontSize: 16},

  // ---- house ----
  house: {position: 'relative', overflow: 'hidden', backgroundColor: NIGHT, color: '#FFFFFF'},
  houseIn: {position: 'relative', display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, minHeight: {default: 760, [STACK]: 0}, zIndex: 1, pointerEvents: 'none'},
  houseText: {pointerEvents: 'auto', paddingBlockStart: {default: 56, [PHONE]: 28}, paddingBlockEnd: {default: 40, [STACK]: 24}},
  houseStage: {position: {default: 'absolute', [STACK]: 'relative'}, insetBlock: 0, insetInlineEnd: 0, width: {default: 'max(64%, calc(100% - 520px))', [STACK]: '100%'}, height: {default: '100%', [STACK]: 480, [PHONE]: 340}},
  // Lets the stage come out of the dark instead of starting at a hard edge.
  houseEdge: {position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: 220, display: {default: 'block', [STACK]: 'none'}, backgroundImage: \`linear-gradient(to right, \${NIGHT}, transparent)\`, pointerEvents: 'none'},
  h1: {margin: 0, color: 'inherit', fontSize: {default: 64, [PHONE]: 47}, lineHeight: {default: '68px', [PHONE]: '51px'}, fontWeight: 790, letterSpacing: '-0.052em', textWrap: 'balance'},
  lede: {margin: 0, marginBlockStart: 16, fontSize: 18, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  cues: {margin: 0, marginBlockStart: 24, marginInline: {default: -14, [PHONE]: -8}, padding: 0, listStyle: 'none'},
  cue: {
    position: 'relative',
    overflow: 'hidden',
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    columnGap: 10,
    alignItems: 'center',
    width: '100%',
    minHeight: 46,
    paddingInline: {default: 14, [PHONE]: 8},
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255,255,255,0.08)'},
    color: '#FFFFFF',
    font: 'inherit',
    fontSize: 17,
    textAlign: 'start',
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: -2,
  },
  cueOn: {backgroundColor: {default: 'rgba(255,255,255,0.14)', ':hover': 'rgba(255,255,255,0.14)'}, fontWeight: 650},
  cueQuiet: {color: 'rgba(255,255,255,0.66)', fontWeight: 450},
  cueRun: {position: 'absolute', insetInline: 0, insetBlockEnd: 0, height: 3, backgroundColor: '#FFFFFF', transformOrigin: '0 50%'},
  go: {display: 'flex', alignItems: 'center', gap: 16, marginBlockStart: 18},

  // ---- stage ----
  stage: {position: 'relative', overflow: 'hidden', width: '100%', height: '100%', backgroundColor: NIGHT},
  stageSvg: {display: 'block', width: '100%', height: '100%'},
  beam: {mixBlendMode: 'screen'},
  hit: {cursor: 'pointer'},
  drag: {cursor: 'grab', touchAction: 'none'},

  // ---- features ----
  section: {paddingBlockStart: {default: 104, [PHONE]: 68}},
  h2: {margin: 0, color: 'inherit', fontSize: {default: 50, [PHONE]: 35}, lineHeight: {default: '51px', [PHONE]: '37px'}, fontWeight: 780, letterSpacing: '-0.045em', textWrap: 'balance', maxWidth: 680},
  pair: {display: 'grid', gridTemplateColumns: {default: '400px minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, columnGap: 56, rowGap: 20, marginBlockStart: {default: 40, [PHONE]: 24}, alignItems: 'start'},
  preview: {position: 'relative', overflow: 'hidden', height: {default: 540, [STACK]: 440, [PHONE]: 270}, borderRadius: 24, backgroundColor: NIGHT, order: {default: 2, [STACK]: 0}},
  features: {margin: 0, padding: 0, listStyle: 'none', order: 1, minHeight: {default: 540, [STACK]: 0}},
  feature: {borderBlockStartWidth: {default: 1, ':first-child': 0}, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--li-line)'},
  featureHead: {
    display: 'block',
    width: '100%',
    paddingBlock: 17,
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: {default: 'var(--color-text-secondary)', ':hover': 'var(--color-text-primary)'},
    font: 'inherit',
    fontSize: 23,
    lineHeight: '28px',
    fontWeight: 700,
    letterSpacing: '-0.028em',
    textAlign: 'start',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
  },
  featureOn: {color: {default: 'var(--color-text-primary)', ':hover': 'var(--color-text-primary)'}},
  featureText: {margin: 0, marginBlockStart: -8, fontSize: 17, lineHeight: '26px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},
  control: {paddingBlockStart: 16, paddingBlockEnd: 24},
  gels: {display: 'flex', flexWrap: 'wrap', gap: 8, marginBlockStart: 10},
  gel: (color: string) => ({
    width: 42,
    height: 42,
    padding: 0,
    borderWidth: 0,
    borderRadius: 10,
    backgroundColor: color,
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 2},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: 5,
  }),
  gelOn: {boxShadow: '0 0 0 3px var(--color-background-body), 0 0 0 6px var(--color-text-primary)'},
  lampRow: {display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center'},
  split: {display: 'flex', justifyContent: 'space-between', gap: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  row: {display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14},

  phone: {
    position: 'absolute',
    insetBlockEnd: {default: -26, [PHONE]: -120},
    insetInlineEnd: {default: 44, [PHONE]: 16},
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    boxSizing: 'border-box',
    width: {default: 216, [PHONE]: 168},
    height: {default: 400, [PHONE]: 330},
    paddingBlockStart: {default: 40, [PHONE]: 26},
    paddingInline: 14,
    borderRadius: 38,
    borderWidth: 7,
    borderStyle: 'solid',
    borderColor: '#34313F',
    backgroundColor: '#000000',
    color: '#FFFFFF',
    textAlign: 'center',
    boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
  },
  phoneNext: {fontSize: 14, lineHeight: '18px', color: '#B8B3C9'},
  phoneName: {fontSize: {default: 22, [PHONE]: 18}, lineHeight: {default: '26px', [PHONE]: '22px'}, fontWeight: 720, letterSpacing: '-0.025em'},
  phoneGo: {
    width: {default: 142, [PHONE]: 92},
    height: {default: 142, [PHONE]: 92},
    marginBlockStart: {default: 26, [PHONE]: 12},
    borderWidth: 0,
    borderRadius: '50%',
    backgroundColor: {default: '#2FD06A', ':hover': '#46DD7E'},
    color: '#04210F',
    font: 'inherit',
    fontSize: {default: 40, [PHONE]: 28},
    fontWeight: 800,
    letterSpacing: '-0.04em',
    cursor: 'pointer',
    outlineWidth: {default: 0, ':focus-visible': 3},
    outlineStyle: 'solid',
    outlineColor: '#FFFFFF',
    outlineOffset: 3,
    transform: {default: 'none', ':active': 'scale(0.95)'},
    transitionProperty: 'transform',
    transitionDuration: {default: '100ms', [REDUCED]: '0ms'},
  },

  // ---- plan ----
  both: {display: 'grid', gridTemplateColumns: {default: 'minmax(0, 1fr) minmax(0, 1fr)', [STACK]: 'minmax(0, 1fr)'}, gap: {default: 16, [PHONE]: 10}, marginBlockStart: {default: 32, [PHONE]: 24}},
  plan: {height: {default: 420, [PHONE]: 300}, borderRadius: 24, overflow: 'hidden', backgroundColor: 'var(--li-paper)'},
  planStage: {height: {default: 420, [PHONE]: 270}, borderRadius: 24, overflow: 'hidden'},
  planText: {fill: 'var(--color-text-secondary)', fontFamily: 'var(--font-family-body)', fontSize: 17, fontWeight: 600, textAnchor: 'middle'},
  planNumber: {fontFamily: 'var(--font-family-body)', fontSize: 32, fontWeight: 750, textAnchor: 'middle', pointerEvents: 'none'},
  planLamp: {cursor: 'pointer', outlineWidth: {default: 0, ':focus-visible': 3}, outlineStyle: 'solid', outlineColor: 'var(--color-accent)', outlineOffset: 4, borderRadius: 12},
  sub: {margin: 0, marginBlockStart: 14, maxWidth: 580, fontSize: 18, lineHeight: '27px', color: 'var(--color-text-secondary)', textWrap: 'pretty'},

  // ---- prices ----
  prices: {margin: 0, marginBlockStart: 24, padding: 0, listStyle: 'none'},
  price: {display: 'grid', gridTemplateColumns: {default: '220px 200px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr) auto'}, columnGap: 24, rowGap: 2, alignItems: 'baseline', paddingBlock: 18, borderBlockStartWidth: 1, borderBlockStartStyle: 'solid', borderBlockStartColor: 'var(--li-line)'},
  priceName: {fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-0.025em'},
  priceNote: {color: 'var(--color-text-secondary)', gridColumn: {default: 'auto', [PHONE]: '1 / -1'}},

  // ---- close ----
  close: {position: 'relative', overflow: 'hidden', marginBlockStart: {default: 104, [PHONE]: 68}, backgroundColor: NIGHT, color: '#FFFFFF', paddingBlock: {default: 120, [PHONE]: 84}},
  closeIn: {position: 'relative', textAlign: 'center', pointerEvents: 'none'},
  closeTitle: {margin: 0, fontSize: {default: 120, [STACK]: 84, [PHONE]: 56}, lineHeight: {default: '112px', [STACK]: '82px', [PHONE]: '55px'}, fontWeight: 800, letterSpacing: '-0.06em', textWrap: 'balance', color: NIGHT},
  closeButton: {marginBlockStart: 36, pointerEvents: 'auto', display: 'inline-block'},
  footer: {display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingBlock: 28, color: 'var(--color-text-secondary)'},
});

// ============= LIGHT =============

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const css = (rgb: Rgb) => \`rgb(\${rgb.map(Math.round).join(' ')})\`;
const mixLook = (a: Look, b: Look, t: number): Look => ({
  lamps: a.lamps.map((lamp, i) => ({
    // A lamp that is off takes the new gel at once, so it never fades through gray.
    gel: lamp.level < 0.02 ? b.lamps[i].gel : mixRgb(lamp.gel, b.lamps[i].gel, t),
    level: mix(lamp.level, b.lamps[i].level, t),
    aim: mix(lamp.aim, b.lamps[i].aim, t),
  })),
  wall: mixRgb(a.wall, b.wall, t),
  moon: mix(a.moon, b.moon, t),
});

/** Runs a look toward a target over a cue's own time. \`t\` is how far along. */
function useFade(start: Look): {now: Look; t: number; fade: (to: Look, seconds: number) => void} {
  const [now, setNow] = useState(start);
  const [t, setT] = useState(1);
  const live = useRef(start);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const fade = (to: Look, seconds: number) => {
    cancelAnimationFrame(frame.current);
    const from = live.current;
    if (seconds <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      live.current = to;
      setNow(to);
      setT(1);
      return;
    }
    let begin = 0;
    const step = (time: number) => {
      if (begin === 0) begin = time;
      const share = Math.min(1, (time - begin) / (seconds * 1000));
      const eased = share * share * (3 - 2 * share);
      live.current = mixLook(from, to, eased);
      setNow(live.current);
      setT(share);
      if (share < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  return {now, t, fade};
}

// ============= STAGE =============

const FLOOR = 446;
const HEADS = [30, 96, 158, 232, 300, 372, 436, 508, 580, 646, 716, 790, 852, 926, 984];

interface StageProps {
  look: Look;
  actor?: number;
  selected?: number;
  onLamp?: (index: number) => void;
  onActor?: (x: number) => void;
  /** Left edge and width of the part of the stage to show. */
  crop?: [number, number];
  label: string;
}

function Actor({x, glow, rim}: {x: number; glow: number; rim: string}) {
  return (
    <g transform={\`translate(\${x} 524)\`}>
      <ellipse cy={4} rx={40} ry={8} fill="#000000" fillOpacity={0.5} />
      <g fill="#0B0911">
        <circle cy={-150} r={17} />
        <path d="M-17 -150Q-18 -170 0 -171Q18 -170 17 -150Q24 -136 18 -128Q14 -140 12 -152Q0 -158 -12 -152Q-14 -140 -18 -128Q-24 -136 -17 -150Z" />
        <path d="M-20 -124Q0 -134 20 -124L26 -74L18 -72L22 -44L38 0H-38L-22 -44L-18 -72L-26 -74Z" />
        <path d="M20 -122Q42 -108 54 -138L62 -134Q52 -92 22 -98Z" />
      </g>
      <g fill="none" stroke={rim} strokeOpacity={Math.min(1, glow)} strokeWidth={3.500} strokeLinecap="round">
        <path d="M-14 -160Q-6 -170 6 -168M-20 -122L-25 -78M20 -122Q42 -108 54 -138M-23 -42L-36 -4M24 -42L36 -4" />
      </g>
    </g>
  );
}

function Stage({look: now, actor = 500, selected, onLamp, onActor, crop = [0, 1000], label}: StageProps) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const isDragging = useRef(false);
  const total = now.lamps.reduce((sum, lamp) => sum + lamp.level, 0);
  // The actor picks up the color of whichever lamps land near them.
  let glow = 0;
  let rim: Rgb = [0, 0, 0];
  now.lamps.forEach(lamp => {
    const near = lamp.level * Math.max(0, 1 - Math.abs(lamp.aim - actor) / 190);
    glow += near;
    rim = [rim[0] + lamp.gel[0] * near, rim[1] + lamp.gel[1] * near, rim[2] + lamp.gel[2] * near];
  });
  const rimColor = css(glow > 0 ? [rim[0] / glow, rim[1] / glow, rim[2] / glow] : [40, 40, 60]);
  const place = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return;
    onActor?.(Math.round(Math.min(860, Math.max(140, (event.clientX - matrix.e) / matrix.a))));
  };
  return (
    <div {...stylex.props(s.stage)}>
      <svg
        ref={svg}
        viewBox={\`\${crop[0]} 0 \${crop[1]} 640\`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={label}
        onPointerDown={event => {
          if (!onActor) return;
          isDragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          place(event);
        }}
        onPointerMove={event => {
          if (isDragging.current) place(event);
        }}
        onPointerUp={() => {
          isDragging.current = false;
        }}
        {...stylex.props(s.stageSvg, onActor && s.drag)}>
        <defs>
          <linearGradient id={\`\${id}w\`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={css(now.wall)} stopOpacity="0.1" />
            <stop offset="1" stopColor={css(now.wall)} stopOpacity="1" />
          </linearGradient>
          {now.lamps.map((lamp, i) => (
            <linearGradient key={i} id={\`\${id}b\${i}\`} gradientUnits="userSpaceOnUse" x1={LAMP_X[i]} y1={64} x2={lamp.aim} y2={530}>
              <stop offset="0" stopColor={css(lamp.gel)} stopOpacity={0.95 * lamp.level} />
              <stop offset="0.35" stopColor={css(lamp.gel)} stopOpacity={0.42 * lamp.level} />
              <stop offset="1" stopColor={css(lamp.gel)} stopOpacity={0.12 * lamp.level} />
            </linearGradient>
          ))}
        </defs>

        <rect x={-400} width={1800} height={640} fill={NIGHT} />
        <rect x={-400} y={70} width={1800} height={FLOOR - 70} fill={\`url(#\${id}w)\`} />
        <circle cx={690} cy={226} r={82} fill="#EAF0FF" fillOpacity={now.moon * 0.92} />
        <path d={\`M-400 \${FLOOR}H1400V640H-400Z\`} fill="#15121E" />
        <path d={\`M-400 \${FLOOR}H1400V640H-400Z\`} fill={css(now.wall)} fillOpacity={0.2} />

        {/* The set: a doorway and a bare tree. */}
        <g fill="#0B0911">
          <path d={\`M206 \${FLOOR + 24}V232H332V\${FLOOR + 24}H316V248H222V\${FLOOR + 24}Z\`} />
          <path d="M196 470H342V482H196Z" />
          <path d={\`M786 \${FLOOR + 30}Q800 380 790 300L752 238L758 234L794 282L798 214L806 214L808 276L852 212L858 217L816 300Q820 338 830 324L872 290L876 296L832 344Q816 390 826 \${FLOOR + 30}Z\`} />
        </g>

        {now.lamps.map((lamp, i) =>
          lamp.level > 0.01 ? (
            <g key={i} {...stylex.props(s.beam)}>
              <path d={\`M\${LAMP_X[i] - 9} 66H\${LAMP_X[i] + 9}L\${lamp.aim + 92} 530A92 24 0 0 1 \${lamp.aim - 92} 530Z\`} fill={\`url(#\${id}b\${i})\`} />
              <ellipse cx={lamp.aim} cy={530} rx={92} ry={24} fill={css(lamp.gel)} fillOpacity={0.62 * lamp.level} />
            </g>
          ) : null,
        )}

        <Actor x={actor} glow={glow} rim={rimColor} />

        <rect x={-400} y={30} width={1800} height={9} fill="#2A2636" />
        <path d={Array.from({length: 45}, (_, i) => \`M\${-400 + i * 40} 39L\${-380 + i * 40} 14L\${-360 + i * 40} 39\`).join('')} fill="none" stroke="#2A2636" strokeWidth={4} />
        <rect x={-400} y={10} width={1800} height={6} fill="#2A2636" />
        {now.lamps.map((lamp, i) => {
          const angle = (-Math.atan2(lamp.aim - LAMP_X[i], 466) * 180) / Math.PI;
          return (
            <g key={i} transform={\`translate(\${LAMP_X[i]} 44)\`} onClick={() => onLamp?.(i)} {...stylex.props(onLamp && s.hit)}>
              {onLamp && <rect x={-50} y={-40} width={100} height={110} fill="transparent" />}
              <g transform={\`rotate(\${angle})\`}>
                <path d="M-15 -6H15L19 26H-19Z" fill="#3B364B" />
                <rect x={-21} y={24} width={42} height={7} rx={3} fill="#565069" />
                <ellipse cy={31} rx={16} ry={4.500} fill={lamp.level > 0.01 ? css(mixRgb([60, 56, 74], mixRgb(lamp.gel, [255, 255, 255], 0.5), lamp.level)) : '#1B1826'} />
              </g>
              {selected === i && <path d="M0 48L-9 62H9Z" fill="#FFFFFF" />}
            </g>
          );
        })}

        <g fill="#050409">
          {[-4, -3, -2, -1].map(i => (
            <circle key={i} cx={i * 70} cy={640} r={24} />
          ))}
          {HEADS.map((x, i) => (
            <g key={x} transform={\`translate(\${x} \${636 + ((i * 7) % 3) * 6})\`}>
              <circle cy={-22} r={20 + (i % 3) * 2} />
              <path d="M-40 30Q-34 -4 0 -4Q34 -4 40 30Z" />
            </g>
          ))}
        </g>
        {total < 0.05 && <rect x={-400} width={1800} height={640} fill={NIGHT} fillOpacity={0.4} />}
      </svg>
    </div>
  );
}

function LimelightMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
      <path d="M9 2H19L21 10H7Z" fill="currentColor" />
      <path d="M8 13H20L27 27H1Z" fill="var(--color-accent)" />
    </svg>
  );
}

// ============= SECTIONS =============

function House({onStart}: {onStart: () => void}) {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [at, setAt] = useState(1);
  const {now, t, fade} = useFade(CUES[1].look);
  const run = (i: number) => {
    setAt(i);
    fade(CUES[i].look, CUES[i].seconds);
  };
  const next = (at + 1) % CUES.length;
  return (
    <section style={inTheDark} {...stylex.props(s.house)}>
      <div {...stylex.props(s.wrap, s.houseIn)}>
        <div {...stylex.props(s.houseText)}>
          <h1 {...stylex.props(s.h1)}>Light the whole show from a laptop</h1>
          <p {...stylex.props(s.lede)}>Limelight runs every lamp in the theater. Write your cues once, then press Go.</p>
          <ol {...stylex.props(s.cues)}>
            {CUES.map((cue, i) => {
              const isOn = i === at;
              return (
                <li key={cue.id}>
                  <button type="button" aria-current={isOn ? 'step' : undefined} onClick={() => run(i)} {...stylex.props(s.cue, isOn && s.cueOn)}>
                    <span {...stylex.props(s.cueQuiet)}>{cue.id}</span>
                    <span>{cue.name}</span>
                    <span {...stylex.props(s.cueQuiet)}>{cue.seconds} s</span>
                    {isOn && t < 1 && <span style={{transform: \`scaleX(\${t})\`}} {...stylex.props(s.cueRun)} />}
                  </button>
                </li>
              );
            })}
          </ol>
          <div {...stylex.props(s.go)}>
            <Button size="lg" variant="primary" label={\`Go to \${CUES[next].name.toLowerCase()}\`} onClick={() => run(next)} xstyle={s.tall} />
            <Button size="lg" variant="ghost" label="Start free" onClick={onStart} xstyle={s.tall} />
          </div>
        </div>
      </div>
      <div {...stylex.props(s.houseStage)}>
        <Stage look={now} crop={isPhone ? [170, 660] : [-30, 1060]} label={\`A stage lit for \${CUES[at].name}\`} />
        <div {...stylex.props(s.houseEdge)} />
      </div>
    </section>
  );
}

function Features() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const [open, setOpen] = useState<FeatureId>('paint');
  const {now, t, fade} = useFade(CUES[2].look);
  const [target, setTarget] = useState(CUES[2].look);
  const [lamp, setLamp] = useState(2);
  const [seconds, setSeconds] = useState(4);
  const [isDay, setDay] = useState(false);
  const [actor, setActor] = useState(500);
  const [isFollowing, setFollowing] = useState(true);
  const [cue, setCue] = useState(2);

  const go = (to: Look, time: number) => {
    setTarget(to);
    fade(to, time);
  };
  const aimAt = (x: number, from: Look): Look => ({...from, lamps: from.lamps.map((item, i) => (i === 2 || i === 3 ? {gel: CLEAR, level: 1, aim: x} : {...item, level: Math.min(item.level, 0.45)}))});
  const show = (id: FeatureId) => {
    setOpen(id);
    if (id === 'follow') go(isFollowing ? aimAt(actor, CUES[2].look) : CUES[2].look, 0.7);
    else {
      setActor(500);
      if (id === 'remote') go(CUES[cue].look, 0.7);
      if (id === 'fade') go(isDay ? CUES[0].look : CUES[2].look, 0.7);
    }
  };
  const walk = (x: number) => {
    setActor(x);
    if (isFollowing) go(aimAt(x, CUES[2].look), 0);
  };
  const paint = (rgb: Rgb) => go({...target, lamps: target.lamps.map((item, i) => (i === lamp ? {...item, gel: rgb, level: Math.max(0.9, item.level)} : item))}, 0.4);
  const nextCue = (cue + 1) % CUES.length;

  const controls: Record<FeatureId, ReactNode> = {
    paint: (
      <>
        <div role="group" aria-label="Lamp" {...stylex.props(s.lampRow)}>
          <span>Lamp</span>
          {LAMP_X.map((x, i) => (
            <Button key={x} size="sm" variant={i === lamp ? 'primary' : 'secondary'} label={\`\${i + 1}\`} aria-label={\`Lamp \${i + 1}\`} aria-pressed={i === lamp} onClick={() => setLamp(i)} />
          ))}
        </div>
        <div role="group" aria-label="Gel" {...stylex.props(s.gels)}>
          {GELS.map(gel => {
            const color = css(gel.rgb);
            const isOn = target.lamps[lamp].gel === gel.rgb;
            return <button key={gel.name} type="button" title={gel.name} aria-label={gel.name} aria-pressed={isOn} onClick={() => paint(gel.rgb)} {...stylex.props(s.gel(color), isOn && s.gelOn)} />;
          })}
        </div>
      </>
    ),
    fade: (
      <>
        <div {...stylex.props(s.split)}>
          <span>Fade time</span>
          <span>{seconds.toFixed(1)} s</span>
        </div>
        <Slider label="Fade time" isLabelHidden valueDisplay="none" min={0.1} max={10} step={0.1} value={seconds} onChange={(value: number) => setSeconds(value)} formatValue={value => \`\${value.toFixed(1)} seconds\`} />
        <div style={{marginTop: 12}}>
          <Button
            size="lg"
            variant="primary"
            label={t < 1 ? \`\${Math.round(t * 100)}%\` : isDay ? 'Bring up the moon' : 'Bring up the sun'}
            onClick={() => {
              setDay(!isDay);
              go(isDay ? CUES[2].look : CUES[0].look, seconds);
            }}
          />
        </div>
      </>
    ),
    follow: (
      <>
        <Slider label="Actor" isLabelHidden valueDisplay="none" min={140} max={860} step={5} value={actor} onChange={(value: number) => walk(value)} formatValue={value => \`\${Math.round((value - 140) / 7.2)}% across the stage\`} />
        <div style={{marginTop: 12}}>
          <Switch
            label="Follow the actor"
            value={isFollowing}
            onChange={checked => {
              setFollowing(checked);
              go(checked ? aimAt(actor, CUES[2].look) : CUES[2].look, 0.7);
            }}
          />
        </div>
      </>
    ),
    remote: (
      <div role="status" {...stylex.props(s.row)}>
        <span>
          On stage now: <strong>{CUES[cue].name}</strong>
        </span>
      </div>
    ),
  };

  return (
    <div {...stylex.props(s.pair)}>
      <div {...stylex.props(s.preview)}>
        <Stage look={now} actor={actor} crop={isPhone ? [130, 740] : [60, 880]} selected={open === 'paint' ? lamp : undefined} onLamp={open === 'paint' ? setLamp : undefined} onActor={open === 'follow' ? walk : undefined} label="Preview of the stage" />
        {open === 'remote' && (
          <div {...stylex.props(s.phone)}>
            <span {...stylex.props(s.phoneNext)}>Next</span>
            <span {...stylex.props(s.phoneName)}>{CUES[nextCue].name}</span>
            <button
              type="button"
              aria-label={\`Go to \${CUES[nextCue].name}\`}
              onClick={() => {
                setCue(nextCue);
                go(CUES[nextCue].look, CUES[nextCue].seconds);
              }}
              {...stylex.props(s.phoneGo)}>
              Go
            </button>
          </div>
        )}
      </div>
      <ul {...stylex.props(s.features)}>
        {FEATURES.map(feature => {
          const isOn = feature.id === open;
          return (
            <li key={feature.id} {...stylex.props(s.feature)}>
              <h3 style={{margin: 0}}>
                <button type="button" aria-expanded={isOn} onClick={() => show(feature.id)} {...stylex.props(s.featureHead, isOn && s.featureOn)}>
                  {feature.title}
                </button>
              </h3>
              {isOn && (
                <>
                  <p {...stylex.props(s.featureText)}>{feature.text}</p>
                  <div {...stylex.props(s.control)}>{controls[feature.id]}</div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The same six lamps from above, drawn the way a lighting plan is drawn. */
function Plan() {
  const isPhone = useMediaQuery('(max-width: 640px)');
  const start = CUES[4].look;
  const [isOn, setOn] = useState([true, false, true, true, false, true]);
  const lit = (on: boolean[]): Look => ({...start, lamps: start.lamps.map((lamp, i) => ({...lamp, level: on[i] ? 1 : 0}))});
  const {now, fade} = useFade(lit([true, false, true, true, false, true]));
  const flip = (i: number) => {
    const next = isOn.map((value, j) => (j === i ? !value : value));
    setOn(next);
    fade(lit(next), 0.5);
  };
  return (
    <div {...stylex.props(s.both)}>
      <div {...stylex.props(s.plan)}>
        <svg viewBox="0 0 1000 680" width="100%" height="100%" role="group" aria-label="Lighting plan">
          <path d={Array.from({length: 19}, (_, i) => \`M\${50 + i * 50} 40V640\`).join('') + Array.from({length: 13}, (_, i) => \`M50 \${40 + i * 50}H950\`).join('')} stroke="var(--li-line)" strokeWidth={1.500} />
          <path d="M50 40H950V470Q500 590 50 470Z" fill="none" stroke="var(--color-text-primary)" strokeWidth={4} />
          <path d="M210 150H336" stroke="var(--color-text-primary)" strokeWidth={9} />
          <path d="M210 150A126 126 0 0 1 298 60" fill="none" stroke="var(--color-text-primary)" strokeWidth={2.500} />
          <circle cx={806} cy={150} r={34} fill="none" stroke="var(--color-text-primary)" strokeWidth={4} />
          <path d="M806 116V184M772 150H840" stroke="var(--color-text-primary)" strokeWidth={2.500} />
          {start.lamps.map((lamp, i) =>
            isOn[i] ? <path key={i} d={\`M\${LAMP_X[i]} 560L\${lamp.aim - 78} 316A78 58 0 0 1 \${lamp.aim + 78} 316Z\`} fill={css(lamp.gel)} fillOpacity={0.4} stroke={css(lamp.gel)} strokeWidth={3} /> : null,
          )}
          <circle cx={500} cy={330} r={15} fill="var(--color-text-primary)" />
          <path d="M30 594H970" stroke="var(--color-text-primary)" strokeWidth={8} strokeLinecap="round" />
          {start.lamps.map((lamp, i) => (
            <g
              key={i}
              role="switch"
              tabIndex={0}
              aria-checked={isOn[i]}
              aria-label={\`Lamp \${i + 1}\`}
              onClick={() => flip(i)}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                flip(i);
              }}
              {...stylex.props(s.planLamp)}>
              <path d={\`M\${LAMP_X[i] - 36} 550H\${LAMP_X[i] + 36}L\${LAMP_X[i] + 28} 640H\${LAMP_X[i] - 28}Z\`} fill={isOn[i] ? css(lamp.gel) : 'var(--li-paper)'} stroke="var(--color-text-primary)" strokeWidth={4} strokeLinejoin="round" />
              <text x={LAMP_X[i]} y={608} style={{fill: isOn[i] ? '#14111F' : 'var(--color-text-primary)'}} {...stylex.props(s.planNumber)}>
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div {...stylex.props(s.planStage)}>
        <Stage look={now} crop={isPhone ? [130, 740] : [40, 920]} label={\`The stage with \${isOn.filter(Boolean).length} lamps on\`} />
      </div>
    </div>
  );
}

/** Text you can only read where the light falls. */
function Closing({isStarted, onStart}: {isStarted: boolean; onStart: () => void}) {
  const [light, setLight] = useState({x: 50, y: 42});
  // At rest the light covers the whole line, however narrow the page is.
  const reach = useMediaQuery('(min-width: 1000px)') ? '62% 78%' : '86% 84%';
  return (
    <section
      style={{...inTheDark, backgroundImage: \`radial-gradient(ellipse \${reach} at \${light.x}% \${light.y}%, #FFF3D0 0%, #F3D48F 46%, rgba(120, 88, 50, 0.55) 62%, \${NIGHT} 78%)\`}}
      onPointerMove={event => {
        const box = event.currentTarget.getBoundingClientRect();
        setLight({x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100});
      }}
      onPointerLeave={() => setLight({x: 50, y: 42})}
      {...stylex.props(s.close)}>
      <div {...stylex.props(s.wrap, s.closeIn)}>
        <h2 {...stylex.props(s.closeTitle)}>You’re on in five</h2>
        <div style={{'--color-accent': '#14111F', '--color-on-accent': '#FFFFFF'} as CSSProperties} {...stylex.props(s.closeButton)}>
          <Button size="lg" variant="primary" icon={isStarted ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined} label={isStarted ? 'Your first show is ready' : 'Start your first show'} onClick={onStart} xstyle={s.tall} />
        </div>
      </div>
    </section>
  );
}

// ============= PAGE =============

export default function MarketingFeatureSections() {
  const [isStarted, setStarted] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const start = () => endRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
  return (
    <div style={theme} {...stylex.props(s.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <LimelightMark />
                Limelight
              </div>
              <Button variant="primary" label="Start free" onClick={start} />
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <main>
              <House onStart={start} />

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Try it on this stage</h2>
                <Features />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>The plan and the stage are one file</h2>
                <p {...stylex.props(s.sub)}>Switch a lamp on the drawing and it comes on in the room. When you move one, the drawing for the crew is already right.</p>
                <Plan />
              </section>

              <section {...stylex.props(s.wrap, s.section)}>
                <h2 {...stylex.props(s.h2)}>Pay for the run, not the rig</h2>
                <ul {...stylex.props(s.prices)}>
                  {PLANS.map(plan => (
                    <li key={plan.name} {...stylex.props(s.price)}>
                      <span {...stylex.props(s.priceName)}>{plan.name}</span>
                      <span>{plan.price}</span>
                      <span {...stylex.props(s.priceNote)}>{plan.text}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <div ref={endRef}>
                <Closing isStarted={isStarted} onStart={() => setStarted(true)} />
              </div>
              <footer {...stylex.props(s.wrap)}>
                <div {...stylex.props(s.footer)}>
                  <span>Limelight works with any DMX or sACN rig.</span>
                  <span>Made backstage in Leeds</span>
                </div>
              </footer>
            </main>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};