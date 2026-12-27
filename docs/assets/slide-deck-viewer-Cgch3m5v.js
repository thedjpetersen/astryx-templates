var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Slide deck viewer, open on a quarterly review for a ferry company.
 *
 * Frame: Layout height="fill". A 60px header holds the deck name, the page
 * shape, the notes toggle and Present. Below it: 112px thumbnail rail |
 * stage that fits the slide to the space left | 184px notes under the stage.
 *
 * Slides are vector drawings on a 960-unit canvas, not images. The stage,
 * the thumbnails and the full-screen show paint the same components, and
 * each one lays itself out again for 16:9 or 4:3. Slides keep their own
 * colors in dark mode, because they are a document; the chrome around them
 * follows the theme.
 *
 * Interaction contract:
 *   arrows, space, Home, End   move through the deck
 *   N                          shows or hides notes
 *   P                          presents from the current slide; Esc stops
 *   notes                      are editable and stay with their slide
 *   skip                       leaves a slide out of the show and its time
 *
 * Responsive contract:
 *   >=768px  rail | stage over notes
 *   <768px   thumbnails become a strip above the stage, the slide takes the
 *            full width, and notes fill the rest of the screen
 *
 * Fixture policy: seven fixed slides, all numbers add up on the slides.
 */

import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Heading} from '@astryxdesign/core/Text';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  NotebookTextIcon,
  PlayIcon,
  XIcon,
} from 'lucide-react';

// ============= SLIDE KIT =============

type Shape = '16:9' | '4:3';

/** Slides are 960 units wide; only the height depends on the shape. */
const W = 960;
const HEIGHT: Record<Shape, number> = {'16:9': 540, '4:3': 720};

const C = {
  navy: '#07304A',
  deep: '#052438',
  sea: '#0E7490',
  tide: '#5FB3C4',
  foam: '#E3F1F4',
  sun: '#FFC53D',
  coral: '#E8562F',
  ink: '#0B2433',
  soft: '#526977',
  line: '#D3DFE4',
  paper: '#FFFFFF',
};

function T({
  x,
  y,
  size,
  weight = 400,
  fill = C.ink,
  anchor = 'start',
  children,
}: {
  x: number;
  y: number;
  size: number;
  weight?: number;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      fill={fill}
      textAnchor={anchor}
      letterSpacing={size > 30 ? -size * 0.018 : 0}
      style={{fontFamily: 'var(--font-family-heading)', fontVariantNumeric: 'tabular-nums'}}>
      {children}
    </text>
  );
}

/** White page with a short headline, and the footer. */
function Page({h, title, page, children}: {h: number; title: string[]; page: number; children: ReactNode}) {
  return (
    <>
      <rect width={W} height={h} fill={C.paper} />
      {title.map((line, i) => (
        <T key={line} x={64} y={86 + i * 44} size={38} weight={700}>
          {line}
        </T>
      ))}
      {children}
      <T x={64} y={h - 28} size={13} fill={C.soft}>
        Tideline Ferries, second quarter 2026
      </T>
      <T x={W - 64} y={h - 28} size={13} fill={C.soft} anchor="end">
        {page}
      </T>
    </>
  );
}

// ============= SLIDES =============

function wave(y: number, amplitude: number, length: number, shift: number, h: number) {
  let d = \`M\${-shift} \${y}\`;
  for (let x = -shift; x < W + length; x += length) {
    d += \`q\${length / 4} \${-amplitude} \${length / 2} 0t\${length / 2} 0\`;
  }
  return \`\${d}V\${h}H\${-shift}Z\`;
}

function TitleSlide({h}: {h: number}) {
  const sea = h * 0.7;
  return (
    <>
      <rect width={W} height={h} fill={C.navy} />
      <circle cx="742" cy={sea - 128} r="104" fill={C.sun} />
      <path d={wave(sea, 9, 240, 0, h)} fill={C.sea} />
      <g transform={\`translate(560 \${sea - 62})\`}>
        <path d="M-6 44h238l-22 34H28Z" fill={C.paper} />
        <path d="M8 60h214l-4 7H12Z" fill={C.coral} />
        <path d="M30 20h164l12 24H22Z" fill={C.foam} />
        <path d="M62 0h92l10 20H56Z" fill={C.paper} />
        <rect x="116" y="-24" width="24" height="24" fill={C.coral} />
        <rect x="116" y="-24" width="24" height="7" fill={C.deep} />
        {[72, 92, 112, 132].map(x => (
          <rect key={x} x={x} y="6" width="12" height="8" rx="2" fill={C.navy} />
        ))}
        {[40, 60, 80, 100, 120, 140, 160, 180].map(x => (
          <circle key={x} cx={x + 3} cy="33" r="4" fill={C.sea} />
        ))}
      </g>
      <path d={wave(sea + 26, 10, 300, 120, h)} fill="#0B5C77" />
      <path d={wave(sea + 72, 12, 380, 40, h)} fill="#084761" />
      <T x={64} y={h * 0.27} size={64} weight={700} fill={C.paper}>
        Second quarter
      </T>
      <T x={64} y={h * 0.27 + 68} size={64} weight={700} fill={C.paper}>
        2026
      </T>
      <T x={64} y={h * 0.27 + 112} size={22} fill="#A9CEDA">
        Tideline Ferries, business review
      </T>
    </>
  );
}

const MONTHS = [
  {name: 'April', then: 1.02, now: 1.13},
  {name: 'May', then: 1.21, now: 1.37},
  {name: 'June', then: 1.43, now: 1.6},
];

function PassengerSlide({h}: {h: number}) {
  const base = h - 104;
  const scale = (base - 196) / 1.6;
  return (
    <Page h={h} page={2} title={['We carried 12% more people']}>
      <T x={58} y={h * 0.5 + 34} size={132} weight={700} fill={C.sea}>
        4.1M
      </T>
      <T x={64} y={h * 0.5 + 76} size={20} fill={C.soft}>
        passengers, up from 3.66 million
      </T>
      {MONTHS.map((month, i) => {
        const x = 520 + i * 132;
        return (
          <g key={month.name}>
            <rect x={x} y={base - month.then * scale} width="44" height={month.then * scale} fill={C.line} />
            <rect x={x + 48} y={base - month.now * scale} width="44" height={month.now * scale} fill={C.sea} />
            <T x={x + 70} y={base - month.now * scale - 10} size={17} weight={700} anchor="middle">
              {month.now.toFixed(2)}
            </T>
            <T x={x + 46} y={base + 26} size={16} fill={C.soft} anchor="middle">
              {month.name}
            </T>
          </g>
        );
      })}
      <rect x="520" y="140" width="12" height="12" fill={C.line} />
      <T x={540} y={151} size={15} fill={C.soft}>2025</T>
      <rect x="596" y="140" width="12" height="12" fill={C.sea} />
      <T x={616} y={151} size={15} fill={C.soft}>2026, millions</T>
    </Page>
  );
}

function RouteSlide({h}: {h: number}) {
  const k = (h - 170) / 370;
  const at = (x: number, y: number): [number, number] => [x, 120 + y * k];
  const [ax, ay] = at(560, 292);
  const ports = [
    {name: 'Skerry', growth: '+31%', x: 792, y: 66, wide: 13},
    {name: 'Norhaven', growth: '+18%', x: 850, y: 208, wide: 9},
    {name: 'Port Ellery', growth: '+15%', x: 462, y: 92, wide: 8},
    {name: 'Low Isle', growth: '+2%', x: 706, y: 322, wide: 3},
  ];
  return (
    <Page h={h} page={3} title={['Three routes', 'brought', 'the growth']}>
      <rect x="400" y="0" width="560" height={h} fill={C.foam} />
      <path d={\`M400 0h150c-6 60-60 70-66 \${120 * k} s40 90 -4 \${200 * k} s-40 60 -80 \${h}Z\`} fill="#C9DDD0" />
      <path d={\`M960 0v\${150 * k}c-60 8-96-20-116-60s20-70 10-90V0Z\`} fill="#C9DDD0" />
      <path d={\`M960 \${h * 0.5}c-50-14-92 4-104 40s30 60 104 66Z\`} fill="#C9DDD0" />
      <ellipse cx={at(722, 338)[0]} cy={at(722, 338)[1]} rx="44" ry="24" fill="#C9DDD0" />
      {ports.map(port => {
        const [x, y] = at(port.x, port.y);
        return (
          <path
            key={port.name}
            d={\`M\${ax} \${ay}Q\${(ax + x) / 2 + 20} \${(ay + y) / 2 - 46} \${x} \${y}\`}
            fill="none"
            stroke={port.wide > 5 ? C.sea : C.tide}
            strokeWidth={port.wide}
            strokeLinecap="round"
          />
        );
      })}
      {ports.map(port => {
        const [x, y] = at(port.x, port.y);
        // Low Isle's route arrives from above, so its label sits beside it.
        const isBeside = port.name === 'Low Isle';
        const [lx, ly] = isBeside ? [x + 22, y + 24] : [x, y];
        const anchor = isBeside ? 'start' : 'middle';
        return (
          <g key={port.name}>
            <circle cx={x} cy={y} r="9" fill={C.paper} stroke={C.navy} strokeWidth="4" />
            <T x={lx} y={ly - 40 + (isBeside ? 12 : 0)} size={16} anchor={anchor} fill={C.navy}>
              {port.name}
            </T>
            <T x={lx} y={ly - 18 + (isBeside ? 12 : 0)} size={20} weight={700} anchor={anchor} fill={C.navy}>
              {port.growth}
            </T>
          </g>
        );
      })}
      <circle cx={ax} cy={ay} r="13" fill={C.sun} stroke={C.navy} strokeWidth="4" />
      <T x={ax} y={ay + 40} size={18} weight={700} anchor="middle" fill={C.navy}>
        Marrow
      </T>
      <T x={64} y={h * 0.5 - 8} size={19} fill={C.soft}>The new Skerry morning boat</T>
      <T x={64} y={h * 0.5 + 18} size={19} fill={C.soft}>filled in its second week.</T>
      <T x={64} y={h * 0.5 + 66} size={19} fill={C.soft}>Low Isle did not move. It has</T>
      <T x={64} y={h * 0.5 + 92} size={19} fill={C.soft}>one sailing a day.</T>
    </Page>
  );
}

const ON_TIME = [88.1, 87.4, 89.6, 90.2, 89.1, 91.0, 91.8, 90.9, 92.6, 93.1, 92.8, 93.9, 94.2];

function OnTimeSlide({h}: {h: number}) {
  const top = 176;
  const base = h - 100;
  const y = (v: number) => base - ((v - 85) / 11) * (base - top);
  const x = (i: number) => 112 + i * 56;
  const line = ON_TIME.map((v, i) => \`\${i ? 'L' : 'M'}\${x(i)} \${y(v)}\`).join('');
  const last = ON_TIME.length - 1;
  return (
    <Page h={h} page={4} title={['94 of every 100 boats left on time']}>
      {[86, 88, 90, 92, 94].map(v => (
        <g key={v}>
          <path
            d={\`M112 \${y(v)}H\${x(last)}\`}
            stroke={v === 92 ? C.coral : C.line}
            strokeWidth={v === 92 ? 2 : 1}
            strokeDasharray={v === 92 ? '2 6' : undefined}
            strokeLinecap="round"
          />
          <T x={96} y={y(v) + 5} size={14} fill={v === 92 ? C.coral : C.soft} anchor="end">
            {v}%
          </T>
        </g>
      ))}
      <path d={\`\${line}V\${base}H112Z\`} fill={C.foam} />
      <path d={line} fill="none" stroke={C.sea} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(ON_TIME[last])} r="9" fill={C.sun} stroke={C.navy} strokeWidth="3" />
      <T x={x(last) + 22} y={y(ON_TIME[last]) + 12} size={30} weight={700}>
        94.2%
      </T>
      <T x={x(last) + 22} y={y(92) + 14} size={15} fill={C.coral}>
        our target
      </T>
      {['April', 'May', 'June'].map((name, i) => (
        <T key={name} x={x([0, 4, 9][i])} y={base + 26} size={15} fill={C.soft}>
          {name}
        </T>
      ))}
    </Page>
  );
}

const DELAYS = [
  {cause: 'Weather', share: 38},
  {cause: 'Loading cars', share: 31, isOurs: true},
  {cause: 'Crew change', share: 14},
  {cause: 'Berth taken', share: 11},
  {cause: 'Repairs', share: 6},
];

function DelaySlide({h}: {h: number}) {
  const top = 166;
  const step = (h - 90 - top) / DELAYS.length;
  return (
    <Page h={h} page={5} title={['Loading cars is the delay we can fix']}>
      {DELAYS.map((row, i) => {
        const y = top + i * step;
        const tall = step * 0.62;
        const wide = row.share * 14;
        return (
          <g key={row.cause}>
            <T x={204} y={y + tall / 2 + 7} size={20} weight={row.isOurs ? 700 : 400} anchor="end">
              {row.cause}
            </T>
            <rect x="224" y={y} width={wide} height={tall} fill={row.isOurs ? C.coral : C.line} />
            <T x={224 + wide + 14} y={y + tall / 2 + 8} size={22} weight={700} fill={row.isOurs ? C.coral : C.ink}>
              {row.share}%
            </T>
          </g>
        );
      })}
      <T x={W - 64} y={top + step + step * 0.31 + 6} size={16} fill={C.soft} anchor="end">
        11 minutes per boat
      </T>
    </Page>
  );
}

const MONEY = [
  {name: 'Tickets', change: 38.2},
  {name: 'Crew', change: -14.1},
  {name: 'Fuel', change: -9.6},
  {name: 'Upkeep', change: -5.2},
  {name: 'Other', change: -4.0},
];

function MoneySlide({h}: {h: number}) {
  const top = 176;
  const base = h - 104;
  const scale = (base - top) / 38.2;
  let level = 0;
  const bars = MONEY.map(row => {
    const from = level;
    level = Math.round((level + row.change) * 10) / 10;
    return {...row, high: Math.max(from, level), low: Math.min(from, level)};
  });
  const all = [...bars, {name: 'Left over', change: level, high: level, low: 0}];
  return (
    <Page h={h} page={6} title={['Of €38.2 million, we kept 5.3']}>
      <path d={\`M64 \${base}H896\`} stroke={C.ink} strokeWidth="2" />
      {all.map((bar, i) => {
        const x = 72 + i * 140;
        const isLast = i === all.length - 1;
        const y = base - bar.high * scale;
        return (
          <g key={bar.name}>
            <rect
              x={x}
              y={y}
              width="104"
              height={(bar.high - bar.low) * scale}
              fill={i === 0 ? C.sea : isLast ? C.sun : C.tide}
            />
            {!isLast && (
              <path
                d={\`M\${x + 104} \${base - (i === 0 ? bar.high : bar.low) * scale}h36\`}
                stroke={C.soft}
                strokeWidth="1.5"
                strokeDasharray="3 4"
              />
            )}
            <T x={x + 52} y={y - 12} size={20} weight={700} anchor="middle">
              {bar.change < 0 ? '−' : ''}
              {Math.abs(bar.change).toFixed(1)}
            </T>
            <T x={x + 52} y={base + 28} size={16} fill={C.soft} anchor="middle">
              {bar.name}
            </T>
          </g>
        );
      })}
    </Page>
  );
}

const ASKS = [
  {what: 'A second car ramp at Port Ellery', why: 'Saves 11 minutes per boat', cost: '€1.8M'},
  {what: 'Two crews for a Sunday timetable', why: 'Sundays sold out nine times', cost: '€0.6M'},
  {what: 'A yes or no on the night boat', why: 'The charter offer ends 1 August', cost: 'Decision'},
];

function AskSlide({h}: {h: number}) {
  const top = 168;
  const step = (h - 76 - top) / ASKS.length;
  return (
    <>
      <rect width={W} height={h} fill={C.navy} />
      <T x={64} y={94} size={42} weight={700} fill={C.paper}>
        What we need from you
      </T>
      {ASKS.map((ask, i) => {
        const y = top + i * step;
        return (
          <g key={ask.what}>
            <path d={\`M64 \${y - 26}H896\`} stroke="#2A5570" strokeWidth="1.5" />
            <T x={64} y={y + step * 0.18} size={26} weight={700} fill={C.paper}>
              {ask.what}
            </T>
            <T x={64} y={y + step * 0.18 + 32} size={18} fill="#A9CEDA">
              {ask.why}
            </T>
            <T x={896} y={y + step * 0.18 + 12} size={32} weight={700} fill={C.sun} anchor="end">
              {ask.cost}
            </T>
          </g>
        );
      })}
      <T x={64} y={h - 28} size={13} fill="#7FA9B8">
        Tideline Ferries, second quarter 2026
      </T>
      <T x={W - 64} y={h - 28} size={13} fill="#7FA9B8" anchor="end">
        7
      </T>
    </>
  );
}

interface Slide {
  id: string;
  title: string;
  /** Planned speaking time. */
  seconds: number;
  notes: string;
  Draw: (props: {h: number}) => ReactNode;
}

const SLIDES: Slide[] = [
  {
    id: 'title', title: 'Second quarter 2026', seconds: 30, Draw: TitleSlide,
    notes: 'Welcome everyone. Seven slides, about nine minutes, and one decision at the end. Please hold questions until slide six.',
  },
  {
    id: 'passengers', title: 'We carried 12% more people', seconds: 75, Draw: PassengerSlide,
    notes: 'June alone was 1.6 million, our busiest month ever. About a third of the growth is the new Skerry boat. The rest came with no change to the timetable.',
  },
  {
    id: 'routes', title: 'Three routes brought the growth', seconds: 90, Draw: RouteSlide,
    notes: 'Skerry is the story here. We expected 60% full by August and reached it in the second week.\\n\\nIf someone asks about Low Isle: one sailing a day, and the pier cannot take a second.',
  },
  {
    id: 'on-time', title: '94 of every 100 boats left on time', seconds: 60, Draw: OnTimeSlide,
    notes: 'We passed our target in the last week of May and stayed above it. Thank the harbor team by name: Ines, Paul, and the night shift.',
  },
  {
    id: 'delays', title: 'Loading cars is the delay we can fix', seconds: 90, Draw: DelaySlide,
    notes: 'We cannot change the weather. Loading is different. At Port Ellery every car goes up one ramp, and that costs 11 minutes a boat. This sets up the first request on the last slide.',
  },
  {
    id: 'money', title: 'Of €38.2 million, we kept 5.3', seconds: 75, Draw: MoneySlide,
    notes: 'Fuel was 0.9 below plan because boats that leave on time do not have to hurry. Pause here for questions.',
  },
  {
    id: 'asks', title: 'What we need from you', seconds: 120, Draw: AskSlide,
    notes: 'Take them one at a time. The night boat is the only one with a deadline, so do not leave the room without an answer.',
  },
];

const clock = (seconds: number) => \`\${Math.floor(seconds / 60)}:\${String(seconds % 60).padStart(2, '0')}\`;

// ============= STYLES =============

/** light-dark() lives here because StyleX rewrites it inside stylex.create. */
const PALETTE = {
  '--color-accent': 'light-dark(#0B6580, #6CC9DE)',
  '--color-on-accent': 'light-dark(#FFFFFF, #03222C)',
  '--color-text-accent': 'light-dark(#0B6580, #6CC9DE)',
  '--sd-stage': 'light-dark(#E4EAEF, #0B0B0C)',
  '--sd-edge': 'light-dark(rgba(5, 36, 56, 0.14), rgba(255, 255, 255, 0.16))',
  '--sd-shadow': 'light-dark(rgba(7, 48, 74, 0.18), rgba(0, 0, 0, 0.6))',
  '--sd-later': 'light-dark(#CAD5DC, #3C4147)',
  '--sd-past': 'light-dark(#8FB9C6, #2F6C7B)',
} as CSSProperties;

const PHONE = '@media (max-width: 767px)';
const CALM = '@media (prefers-reduced-motion: reduce)';
const RING = {default: 'none', ':focus-visible': '2px solid var(--color-accent)'};

const appear = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const s = stylex.create({
  page: {
    height: '100dvh',
    overflow: 'hidden',
    fontFamily: 'var(--font-family-body)',
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-primary)',
  },
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', minHeight: 32},
  brandMark: {width: 28, height: 28, flexShrink: 0},
  names: {minWidth: 0, marginInlineEnd: 'auto', paddingInlineStart: 'var(--spacing-1)'},
  fileMeta: {fontSize: 13, color: 'var(--color-text-secondary)', marginInlineStart: 'var(--spacing-2)', whiteSpace: 'nowrap'},
  // ---- slide surface ----
  surface: {display: 'block', width: '100%', height: 'auto'},
  // ---- thumbnails ----
  rail: {
    height: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    paddingBlock: 'var(--spacing-2)',
    scrollbarWidth: 'none',
  },
  strip: {
    display: 'flex',
    flexShrink: 0,
    gap: 'var(--spacing-1)',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  thumb: {
    display: 'grid',
    gridTemplateColumns: {default: '14px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)'},
    alignItems: 'start',
    columnGap: 5,
    width: {default: '100%', [PHONE]: 92},
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingBlock: 6,
    paddingInlineStart: 6,
    paddingInlineEnd: {default: 9, [PHONE]: 6},
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 11,
    lineHeight: '14px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    cursor: 'pointer',
    outline: 'none',
  },
  thumbNumber: {display: {default: 'block', [PHONE]: 'none'}},
  thumbOn: {color: 'var(--color-text-accent)', fontWeight: 700},
  thumbFrame: {
    position: 'relative',
    display: 'block',
    borderRadius: 4,
    overflow: 'hidden',
    boxShadow: {
      default: '0 0 0 1px var(--sd-edge)',
      ':hover': '0 0 0 2px var(--color-border-emphasized)',
      ':is(button:focus-visible > *)': '0 0 0 2px var(--color-background-body), 0 0 0 4px var(--color-accent)',
    },
  },
  thumbFrameOn: {boxShadow: '0 0 0 1.5px var(--color-background-body), 0 0 0 4px var(--color-accent)'},
  thumbSkipped: {opacity: 0.35},
  skipBadge: {
    position: 'absolute',
    insetBlockEnd: 3,
    insetInlineEnd: 3,
    display: 'grid',
    placeItems: 'center',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
  },
  // ---- stage ----
  main: {display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0},
  stage: {
    display: 'grid',
    gridTemplateRows: {default: 'minmax(0, 1fr) auto', [PHONE]: 'auto auto'},
    flexGrow: {default: 1, [PHONE]: 0},
    flexShrink: {default: 1, [PHONE]: 0},
    minHeight: 0,
    backgroundColor: 'var(--sd-stage)',
    paddingBlockStart: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
  },
  fit: {
    display: 'grid',
    placeItems: 'center',
    minWidth: 0,
    minHeight: 0,
    containerType: {default: 'size', [PHONE]: 'inline-size'},
  },
  sheet: {
    borderRadius: 3,
    overflow: 'hidden',
    boxShadow: '0 0 0 1px var(--sd-edge), 0 12px 36px var(--sd-shadow)',
    animationName: {default: appear, [CALM]: 'none'},
    animationDuration: '180ms',
  },
  pager: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    minHeight: {default: 56, [PHONE]: 52},
    fontVariantNumeric: 'tabular-nums',
  },
  pagerMid: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-1)'},
  pagerCount: {minWidth: 52, textAlign: 'center', fontWeight: 500},
  pagerTitle: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: 'var(--color-text-secondary)',
    display: {default: 'block', [PHONE]: 'none'},
  },
  pagerEnd: {display: 'flex', justifyContent: 'flex-end', gridColumn: 3},
  // ---- notes ----
  notes: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: {default: 0, [PHONE]: 1},
    flexGrow: {default: 0, [PHONE]: 1},
    height: {default: 196, [PHONE]: 'auto'},
    minHeight: 0,
    boxSizing: 'border-box',
    paddingBlockStart: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-8)', [PHONE]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-surface)',
  },
  timing: {display: 'flex', gap: 3, height: 20, alignItems: 'center'},
  beat: {
    height: 20,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    cursor: 'pointer',
    outline: RING,
    borderRadius: 4,
  },
  beatBar: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: {default: 'var(--sd-later)', ':is(button:hover > *)': 'var(--color-text-secondary)'},
  },
  beatPast: {backgroundColor: 'var(--sd-past)'},
  beatNow: {backgroundColor: 'var(--color-accent)', height: 10, borderRadius: 5},
  timingText: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBlockStart: 2,
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  strong: {fontWeight: 600, color: 'var(--color-text-primary)'},
  notesText: {
    flexGrow: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 820,
    marginBlockStart: 'var(--spacing-2)',
    marginInlineStart: -8,
    paddingBlock: 'var(--spacing-1)',
    paddingInline: 8,
    boxSizing: 'border-box',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 17,
    lineHeight: '26px',
    resize: 'none',
    outline: RING,
    outlineOffset: -2,
    '::placeholder': {color: 'var(--color-text-secondary)'},
  },
  // ---- show ----
  show: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: '100vw',
    height: '100dvh',
    backgroundColor: '#000000',
    color: '#FFFFFF',
    containerType: 'size',
    fontFamily: 'var(--font-family-body)',
  },
  showSheet: {
    display: 'block',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    outline: 'none',
    animationName: {default: appear, [CALM]: 'none'},
    animationDuration: '240ms',
  },
  showBar: {
    position: 'absolute',
    insetBlockStart: 12,
    insetInlineEnd: 12,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-1)',
    paddingInlineStart: 'var(--spacing-3)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    opacity: {default: 0.28, ':hover': 1, ':focus-within': 1},
    transitionProperty: 'opacity',
    transitionDuration: '160ms',
  },
  showButton: {
    display: 'grid',
    placeItems: 'center',
    width: 40,
    height: 40,
    padding: 0,
    borderWidth: 0,
    borderRadius: 20,
    backgroundColor: {default: 'transparent', ':hover': 'rgba(255, 255, 255, 0.16)'},
    color: 'inherit',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid #FFFFFF'},
    outlineOffset: -4,
  },
});

// ============= PIECES =============

function SlideArt({slide, shape}: {slide: Slide; shape: Shape}) {
  const h = HEIGHT[shape];
  const Draw = slide.Draw;
  return (
    <svg viewBox={\`0 0 \${W} \${h}\`} role="img" aria-label={slide.title} {...stylex.props(s.surface)}>
      <Draw h={h} />
    </svg>
  );
}

function DeckMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden {...stylex.props(s.brandMark)}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <g fill="none" stroke="var(--color-on-accent)" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="7.500" width="16" height="10" rx="1.500" />
        <path d="M14 17.500V21M10 21.500h8M10 14l2.500-2.500 2 1.500 3.500-3" />
      </g>
    </svg>
  );
}

function Thumb({
  slide,
  number,
  shape,
  isOn,
  isSkipped,
  onPick,
}: {
  slide: Slide;
  number: number;
  shape: Shape;
  isOn: boolean;
  isSkipped: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-slide={slide.id}
      aria-current={isOn ? 'true' : undefined}
      aria-label={\`Slide \${number}, \${slide.title}\${isSkipped ? ', skipped' : ''}\`}
      onClick={onPick}
      {...stylex.props(s.thumb, isOn && s.thumbOn)}>
      <span {...stylex.props(s.thumbNumber)}>{number}</span>
      <span {...stylex.props(s.thumbFrame, isOn && s.thumbFrameOn)}>
        <span {...stylex.props(isSkipped && s.thumbSkipped)}>
          <SlideArt slide={slide} shape={shape} />
        </span>
        {isSkipped && (
          <span {...stylex.props(s.skipBadge)}>
            <EyeOffIcon size={11} />
          </span>
        )}
      </span>
    </button>
  );
}

function Beat({
  slide,
  number,
  isNow,
  isPast,
  onPick,
}: {
  slide: Slide;
  number: number;
  isNow: boolean;
  isPast: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      title={\`\${slide.title}, \${clock(slide.seconds)}\`}
      aria-label={\`Slide \${number}, \${clock(slide.seconds)}\`}
      onClick={onPick}
      style={{flexGrow: slide.seconds, flexBasis: 0}}
      {...stylex.props(s.beat)}>
      <span {...stylex.props(s.beatBar, isPast && s.beatPast, isNow && s.beatNow)} />
    </button>
  );
}

// ============= PAGE =============

export default function SlideDeckViewer() {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [index, setIndex] = useState(2);
  const [shape, setShape] = useState<Shape>('16:9');
  const [hasNotes, setHasNotes] = useState(true);
  const [isShowing, setIsShowing] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(SLIDES.map(slide => [slide.id, slide.notes])),
  );
  const thumbsRef = useRef<HTMLDivElement>(null);

  const slide = SLIDES[index];
  const last = SLIDES.length - 1;
  const ratio = W / HEIGHT[shape];
  const isSkipped = skipped.includes(slide.id);

  const spoken = useMemo(() => SLIDES.filter(item => !skipped.includes(item.id)), [skipped]);
  const total = spoken.reduce((sum, item) => sum + item.seconds, 0);
  const before = SLIDES.slice(0, index)
    .filter(item => !skipped.includes(item.id))
    .reduce((sum, item) => sum + item.seconds, 0);

  /** The show steps over skipped slides; the editor visits every slide. */
  const step = useCallback(
    (direction: 1 | -1) => {
      setIndex(current => {
        let next = current + direction;
        while (isShowing && SLIDES[next] && skipped.includes(SLIDES[next].id)) next += direction;
        return SLIDES[next] ? next : current;
      });
    },
    [isShowing, skipped],
  );

  const present = useCallback(() => {
    setIndex(current => {
      const from = SLIDES.findIndex((item, i) => i >= current && !skipped.includes(item.id));
      return from < 0 ? current : from;
    });
    setIsShowing(true);
  }, [skipped]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target.closest('textarea, input, [role="radiogroup"], [role="radio"]')) return;
      const isButton = target.closest('button') !== null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown') step(1);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') step(-1);
      else if (event.key === ' ' && !isButton) step(event.shiftKey ? -1 : 1);
      else if (event.key === 'Home') setIndex(0);
      else if (event.key === 'End') setIndex(last);
      else if (event.key.toLowerCase() === 'n' && !isShowing) setHasNotes(value => !value);
      else if (event.key.toLowerCase() === 'p' && !isShowing) present();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, present, isShowing, last]);

  useEffect(() => {
    thumbsRef.current
      ?.querySelector(\`[data-slide="\${slide.id}"]\`)
      ?.scrollIntoView({block: 'nearest', inline: 'center'});
  }, [slide.id]);

  const thumbs = SLIDES.map((item, i) => (
    <Thumb
      key={item.id}
      slide={item}
      number={i + 1}
      shape={shape}
      isOn={i === index}
      isSkipped={skipped.includes(item.id)}
      onPick={() => setIndex(i)}
    />
  ));

  return (
    <div style={PALETTE} {...stylex.props(s.page)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={3}>
            <div {...stylex.props(s.header)}>
              <DeckMark />
              <div {...stylex.props(s.names)}>
                <Heading level={1} maxLines={1} style={{fontSize: 16, lineHeight: '24px'}}>
                  Q2 business review
                  {!isPhone && <span {...stylex.props(s.fileMeta)}>{SLIDES.length} slides, {clock(total)} to present</span>}
                </Heading>
              </div>
              {!isPhone && (
                <SegmentedControl label="Page shape" value={shape} onChange={value => setShape(value as Shape)}>
                  <SegmentedControlItem value="16:9" label="16:9" />
                  <SegmentedControlItem value="4:3" label="4:3" />
                </SegmentedControl>
              )}
              <ToggleButton
                label="Notes"
                tooltip="Notes (N)"
                isIconOnly={isPhone}
                isPressed={hasNotes}
                onPressedChange={setHasNotes}
                icon={<Icon icon={NotebookTextIcon} size="sm" color="inherit" />}
              />
              <Button
                variant="primary"
                label="Present"
                tooltip="Present (P)"
                icon={<Icon icon={PlayIcon} size="sm" color="inherit" />}
                onClick={present}
              />
            </div>
          </LayoutHeader>
        }
        start={
          isPhone ? undefined : (
            <LayoutPanel hasDivider width={112} padding={0} isScrollable={false} role="navigation" label="Slides">
              <div ref={thumbsRef} {...stylex.props(s.rail)}>
                {thumbs}
              </div>
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} isScrollable={false} role="main">
            <div {...stylex.props(s.main)}>
              {isPhone && (
                <div ref={thumbsRef} role="navigation" aria-label="Slides" {...stylex.props(s.strip)}>
                  {thumbs}
                </div>
              )}
              <div {...stylex.props(s.stage)}>
                <div {...stylex.props(s.fit)}>
                  <div
                    key={\`\${slide.id}-\${shape}\`}
                    {...stylex.props(s.sheet)}
                    style={{width: isPhone ? '100%' : \`min(100cqw, calc(100cqh * \${ratio}))\`}}>
                    <SlideArt slide={slide} shape={shape} />
                  </div>
                </div>
                <div {...stylex.props(s.pager)}>
                  <span {...stylex.props(s.pagerTitle)}>{isSkipped ? 'Skipped when you present' : slide.title}</span>
                  <div {...stylex.props(s.pagerMid)} style={{gridColumn: 2}}>
                    <IconButton
                      variant="ghost"
                      label="Previous slide"
                      isDisabled={index === 0}
                      icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                      onClick={() => step(-1)}
                    />
                    <span aria-live="polite" {...stylex.props(s.pagerCount)}>
                      {index + 1} of {SLIDES.length}
                    </span>
                    <IconButton
                      variant="ghost"
                      label="Next slide"
                      isDisabled={index === last}
                      icon={<Icon icon={ChevronRightIcon} size="sm" />}
                      onClick={() => step(1)}
                    />
                  </div>
                  <span {...stylex.props(s.pagerEnd)}>
                    <Button
                      size="sm"
                      variant="ghost"
                      label={isSkipped ? 'Include' : 'Skip'}
                      tooltip={isSkipped ? 'Show this slide when you present' : 'Leave this slide out when you present'}
                      icon={<Icon icon={isSkipped ? EyeIcon : EyeOffIcon} size="sm" />}
                      isDisabled={!isSkipped && spoken.length === 1}
                      onClick={() =>
                        setSkipped(list =>
                          isSkipped ? list.filter(id => id !== slide.id) : [...list, slide.id],
                        )
                      }
                    />
                  </span>
                </div>
              </div>
              {hasNotes && (
                <section aria-label="Presenter notes" {...stylex.props(s.notes)}>
                  <div {...stylex.props(s.timing)}>
                    {spoken.map(item => {
                      const at = SLIDES.indexOf(item);
                      return (
                        <Beat
                          key={item.id}
                          slide={item}
                          number={at + 1}
                          isNow={at === index}
                          isPast={at < index}
                          onPick={() => setIndex(at)}
                        />
                      );
                    })}
                  </div>
                  <div {...stylex.props(s.timingText)}>
                    <span>
                      {isSkipped ? (
                        'Not in the show'
                      ) : (
                        <>
                          <span {...stylex.props(s.strong)}>{clock(slide.seconds)}</span> for this slide
                        </>
                      )}
                    </span>
                    <span>
                      starts at {clock(before)} of {clock(total)}
                    </span>
                  </div>
                  <textarea
                    aria-label={\`Notes for slide \${index + 1}\`}
                    placeholder="Add a note for this slide"
                    value={notes[slide.id]}
                    onChange={event => setNotes(all => ({...all, [slide.id]: event.target.value}))}
                    {...stylex.props(s.notesText)}
                  />
                </section>
              )}
            </div>
            <Dialog
              isOpen={isShowing}
              onOpenChange={setIsShowing}
              variant="fullscreen"
              padding={0}
              aria-label="Slide show">
              <div {...stylex.props(s.show)}>
                <button
                  key={slide.id}
                  type="button"
                  aria-label={index === last ? 'End the show' : 'Next slide'}
                  onClick={() => (slide === spoken[spoken.length - 1] ? setIsShowing(false) : step(1))}
                  {...stylex.props(s.showSheet)}
                  style={{width: \`min(100cqw, calc(100cqh * \${ratio}))\`}}>
                  <SlideArt slide={slide} shape={shape} />
                </button>
                <div {...stylex.props(s.showBar)}>
                  {spoken.indexOf(slide) + 1} of {spoken.length}
                  <button
                    type="button"
                    aria-label="End the show"
                    onClick={() => setIsShowing(false)}
                    {...stylex.props(s.showButton)}>
                    <XIcon size={18} />
                  </button>
                </div>
              </div>
            </Dialog>
          </LayoutContent>
        }
      />
    </div>
  );
}
`;export{e as default};