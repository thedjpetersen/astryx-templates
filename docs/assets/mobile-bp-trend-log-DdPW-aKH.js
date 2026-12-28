var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Systa, Blood Pressure Trend Log: what the last reading means, whether the month
 * is heading the right way, and a quick way to add the next one.
 *
 * Frame: header | the reading in focus | a month over the heart association's
 * zones | before and after the medicine | every reading | dock to add one.
 *
 * Every reading is a pair, and its category comes from the worse of the two. The
 * same rule colors the bars, names the reading and draws the zone map used to add
 * one: diastolic runs across, systolic runs up, and one dot sets both.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus five zone colors, always next to the zone's name.
 *
 * Fixture policy: fixed at 6 PM on Saturday, July 4. Days count from June 5.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckIcon, CopyIcon, MinusIcon, PlusIcon} from 'lucide-react';

// ============= ZONES =============

type Zone = 'normal' | 'elevated' | 'stage1' | 'stage2' | 'crisis';

const ZONES: Record<Zone, {name: string; says: string}> = {
  normal: {name: 'Normal', says: 'Under 120 and under 80.'},
  elevated: {name: 'Elevated', says: '120 to 129, and under 80.'},
  stage1: {name: 'High, stage 1', says: '130 to 139, or 80 to 89.'},
  stage2: {name: 'High, stage 2', says: '140 or more, or 90 or more.'},
  crisis: {name: 'Very high', says: 'Over 180, or over 120.'},
};

/** The worse of the two numbers decides. */
function zoneOf(sys: number, dia: number): Zone {
  if (sys > 180 || dia > 120) return 'crisis';
  if (sys >= 140 || dia >= 90) return 'stage2';
  if (sys >= 130 || dia >= 80) return 'stage1';
  return sys >= 120 ? 'elevated' : 'normal';
}

// ============= READINGS =============

interface Reading {
  id: number;
  /** Days since June 5. */
  day: number;
  hour: number;
  time: string;
  sys: number;
  dia: number;
  how: string;
}

const MED_DAY = 15;
const TODAY = 29;
const SPAN = 30;

const START: Reading[] = (
  [
    [0, 7, '7:30 AM', 141, 91, 'Seated, left arm'],
    [1, 19, '7:10 PM', 136, 88, 'Seated, left arm'],
    [3, 8, '8:05 AM', 139, 89, 'Seated, right arm'],
    [4, 7, '7:40 AM', 143, 92, 'Seated, left arm'],
    [6, 20, '8:15 PM', 133, 86, 'Standing'],
    [7, 7, '7:35 AM', 138, 88, 'Seated, left arm'],
    [8, 7, '7:30 AM', 134, 87, 'Seated, left arm'],
    [10, 18, '6:20 PM', 140, 89, 'Seated, right arm'],
    [11, 7, '7:45 AM', 135, 86, 'Seated, left arm'],
    [12, 8, '8:00 AM', 137, 88, 'Seated, left arm'],
    [13, 7, '7:30 AM', 132, 85, 'Seated, left arm'],
    [14, 19, '7:25 PM', 136, 87, 'Seated, left arm'],
    [15, 7, '7:40 AM', 134, 86, 'Seated, left arm'],
    [16, 7, '7:30 AM', 133, 85, 'Seated, left arm'],
    [18, 20, '8:10 PM', 131, 84, 'Standing'],
    [19, 7, '7:35 AM', 129, 82, 'Seated, left arm'],
    [20, 7, '7:30 AM', 130, 83, 'Seated, left arm'],
    [22, 8, '8:20 AM', 126, 81, 'Seated, right arm'],
    [23, 7, '7:40 AM', 128, 80, 'Seated, left arm'],
    [24, 18, '6:40 PM', 125, 79, 'Seated, left arm'],
    [25, 7, '7:30 AM', 124, 80, 'Seated, left arm'],
    [26, 7, '7:45 AM', 127, 79, 'Seated, left arm'],
    [28, 7, '7:30 AM', 123, 78, 'Seated, left arm'],
    [29, 7, '7:40 AM', 128, 78, 'Seated, left arm'],
  ] as [number, number, string, number, number, string][]
).map(([day, hour, time, sys, dia, how], i) => ({id: i + 1, day, hour, time, sys, dia, how}));

function dateOf(day: number): string {
  if (day === TODAY) return 'Today';
  if (day === TODAY - 1) return 'Yesterday';
  return day >= 26 ? \`July \${day - 25}\` : \`June \${day + 5}\`;
}

function average(readings: Reading[]): {sys: number; dia: number} | null {
  if (readings.length === 0) return null;
  const sum = (key: 'sys' | 'dia') =>
    Math.round(readings.reduce((all, each) => all + each[key], 0) / readings.length);
  return {sys: sum('sys'), dia: sum('dia')};
}

// ============= CHART =============

const W = 350;
const H = 232;
const TOP = 170;
const LOW = 60;
const y = (value: number) => ((TOP - value) / (TOP - LOW)) * H;
const x = (reading: Pick<Reading, 'day' | 'hour'>) =>
  6 + ((reading.day + reading.hour / 24) / SPAN) * (W - 50);

function MonthChart({
  readings,
  focus,
  onFocus,
}: {
  readings: Reading[];
  focus: Reading;
  onFocus: (id: number) => void;
}) {
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    const near = readings.reduce((best, each) =>
      Math.abs(x(each) - at) < Math.abs(x(best) - at) ? each : best,
    );
    onFocus(near.id);
  };
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    const by = {ArrowRight: 1, ArrowLeft: -1}[event.key];
    if (by === undefined) return;
    event.preventDefault();
    const next = readings[readings.findIndex(each => each.id === focus.id) + by];
    if (next) onFocus(next.id);
  };
  const line = readings.map(each => {
    const week = readings.filter(one => one.day <= each.day && one.day > each.day - 7);
    return \`\${x(each).toFixed(1)} \${y(average(week)!.sys).toFixed(1)}\`;
  });
  const bands: [Zone, number, number][] = [
    ['stage2', TOP, 140],
    ['stage1', 140, 130],
    ['elevated', 130, 120],
    ['normal', 120, LOW],
  ];
  const med = x({day: MED_DAY, hour: 0});
  return (
    <svg
      viewBox={\`0 0 \${W} \${H + 26}\`}
      role="slider"
      tabIndex={0}
      aria-label="Readings this month"
      aria-valuemin={1}
      aria-valuemax={readings.length}
      aria-valuenow={readings.findIndex(each => each.id === focus.id) + 1}
      aria-valuetext={\`\${dateOf(focus.day)}, \${focus.sys} over \${focus.dia}\`}
      onKeyDown={key}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      {...stylex.props(s.chart)}>
      <clipPath id="systa-plot">
        <rect width={W} height={H} rx="14" />
      </clipPath>
      <g clipPath="url(#systa-plot)">
        {bands.map(([zone, from, to]) => (
          <rect
            key={zone}
            y={y(from)}
            width={W}
            height={y(to) - y(from)}
            fill={\`var(--\${zone}-soft)\`}
          />
        ))}
      </g>
      {[140, 130, 120, 80].map(value => (
        <text
          key={value}
          x={W - 7}
          y={y(value) + (value === 80 ? 4 : 14)}
          textAnchor="end"
          fontSize="12"
          fontWeight="600"
          fill="var(--color-text-secondary)">
          {value}
        </text>
      ))}
      <line
        x1={med}
        x2={med}
        y1="24"
        y2={H}
        stroke="var(--color-text-primary)"
        strokeWidth="1.5"
        strokeDasharray="3 4"
      />
      <text
        x={med}
        y="17"
        textAnchor="middle"
        fontSize="12"
        fontWeight="600"
        fill="var(--color-text-primary)">
        Lisinopril
      </text>
      {readings.map(each => {
        const isOn = each.id === focus.id;
        return (
          <rect
            key={each.id}
            x={x(each) - (isOn ? 4.5 : 3)}
            y={y(each.sys)}
            width={isOn ? 9 : 6}
            height={y(each.dia) - y(each.sys)}
            rx={isOn ? 4.5 : 3}
            fill={\`var(--\${zoneOf(each.sys, each.dia)})\`}
            opacity={isOn ? 1 : 0.62}
            stroke={isOn ? 'var(--color-text-primary)' : 'none'}
            strokeWidth="2"
          />
        );
      })}
      <polyline
        points={line.join(' ')}
        fill="none"
        stroke="var(--color-text-primary)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {[
        [2, 'June 7'],
        [15, 'June 20'],
        [27, 'July 2'],
      ].map(([day, name]) => (
        <text
          key={name}
          x={x({day: day as number, hour: 0})}
          y={H + 19}
          textAnchor="middle"
          fontSize="12"
          fill="var(--color-text-secondary)">
          {name}
        </text>
      ))}
    </svg>
  );
}

// ============= ZONE MAP =============

const MW = 350;
const MH = 262;
const DIA = [50, 130] as const;
const SYS = [90, 195] as const;
const mx = (dia: number) => ((dia - DIA[0]) / (DIA[1] - DIA[0])) * MW;
const my = (sys: number) => MH - ((sys - SYS[0]) / (SYS[1] - SYS[0])) * MH;

function clampTo(value: number, [min, max]: readonly [number, number]): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Diastolic runs across, systolic runs up. One dot, two numbers. */
function ZoneMap({
  sys,
  dia,
  before,
  onChange,
}: {
  sys: number;
  dia: number;
  before: Reading[];
  onChange: (sys: number, dia: number) => void;
}) {
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onChange(
      clampTo(SYS[1] - ((event.clientY - box.top) / box.height) * (SYS[1] - SYS[0]), SYS),
      clampTo(DIA[0] + ((event.clientX - box.left) / box.width) * (DIA[1] - DIA[0]), DIA),
    );
  };
  const zone = zoneOf(sys, dia);
  const areas: [Zone, number, number][] = [
    ['crisis', SYS[1], DIA[1]],
    ['stage2', 181, 121],
    ['stage1', 140, 90],
    ['elevated', 130, 80],
    ['normal', 120, 80],
  ];
  const labels: [Zone, string, number, number][] = [
    ['crisis', 'Very high', 12, 24],
    ['stage2', 'Stage 2', 12, my(181) + 22],
    ['stage1', 'Stage 1', 12, my(140) + 18],
    ['elevated', 'Elevated', 12, my(130) + 18],
    ['normal', 'Normal', 12, my(120) + 20],
  ];
  return (
    <svg
      viewBox={\`0 0 \${MW} \${MH}\`}
      role="application"
      aria-label={\`Drag to set the reading. \${sys} over \${dia}, \${ZONES[zone].name}. The steppers below do the same.\`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={event => {
        if (event.buttons > 0) pick(event);
      }}
      {...stylex.props(s.map)}>
      <clipPath id="systa-map">
        <rect width={MW} height={MH} rx="18" />
      </clipPath>
      <g clipPath="url(#systa-map)">
        {areas.map(([id, top, right]) => (
          <rect
            key={id}
            x="0"
            y={my(top)}
            width={mx(right)}
            height={MH - my(top)}
            fill={\`var(--\${id}-\${id === zone ? 'mid' : 'soft'})\`}
            stroke="var(--color-background-surface)"
            strokeWidth="2"
            style={{transition: 'fill 160ms'}}
          />
        ))}
      </g>
      {labels.map(([id, name, left, top]) => (
        <text
          key={id}
          x={left}
          y={top}
          fontSize="13"
          fontWeight={id === zone ? 700 : 500}
          fill={id === zone ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}>
          {name}
        </text>
      ))}
      {before.map(each => (
        <circle
          key={each.id}
          cx={mx(each.dia)}
          cy={my(each.sys)}
          r="3"
          fill="var(--color-text-primary)"
          opacity="0.2"
        />
      ))}
      <g
        stroke="var(--color-text-primary)"
        strokeWidth="1.5"
        strokeDasharray="2 5"
        strokeLinecap="round">
        <line x1={mx(dia)} x2={mx(dia)} y1={my(sys)} y2={MH} />
        <line x1="0" x2={mx(dia)} y1={my(sys)} y2={my(sys)} />
      </g>
      <circle
        cx={mx(dia)}
        cy={my(sys)}
        r="15"
        fill={\`var(--\${zone})\`}
        stroke="var(--color-background-surface)"
        strokeWidth="4"
        style={{filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.3))'}}
      />
    </svg>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0D1416)',
  '--color-background-body': 'light-dark(#EAF0F1, #070B0C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #172124)',
  '--color-accent': 'light-dark(#0B566B, #83D3E8)',
  '--color-text-accent': 'light-dark(#0B566B, #83D3E8)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04232C)',
  '--color-accent-muted': 'light-dark(#DFEEF2, #163A45)',
  '--normal': 'light-dark(#1E9160, #57CF99)',
  '--normal-soft': 'light-dark(#E9F6F0, #12261F)',
  '--normal-mid': 'light-dark(#BFE6D3, #1E4C3A)',
  '--elevated': 'light-dark(#C99700, #F1CB4F)',
  '--elevated-soft': 'light-dark(#FBF4DC, #2A2512)',
  '--elevated-mid': 'light-dark(#F5E09A, #55491A)',
  '--stage1': 'light-dark(#DD6B14, #FF9D55)',
  '--stage1-soft': 'light-dark(#FDEDDF, #2F2013)',
  '--stage1-mid': 'light-dark(#FACBA4, #633C1C)',
  '--stage2': 'light-dark(#CC2B3B, #FF7480)',
  '--stage2-soft': 'light-dark(#FCE6E8, #32191C)',
  '--stage2-mid': 'light-dark(#F6B6BC, #6A2A32)',
  '--crisis': 'light-dark(#7C1D5E, #EE8ACB)',
  '--crisis-soft': 'light-dark(#F5E3EF, #2B1625)',
  '--crisis-mid': 'light-dark(#E0AFD0, #5E2A4E)',
} as CSSProperties;

/** Sheets are as wide as the column, on a desktop too. */
const SHEET: CSSProperties = {maxWidth: 430};

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  header: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: '8px',
    minHeight: '60px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '10px',
    paddingBlockStart: 'max(6px, env(safe-area-inset-top))',
  },
  scroll: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '28px',
  },
  dock: {
    flexShrink: 0,
    paddingInline: '20px',
    paddingBlockStart: '12px',
    paddingBlockEnd: 'max(20px, env(safe-area-inset-bottom))',
    backgroundColor: 'var(--canvas)',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  grow: {flexGrow: 1, minWidth: 0},
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    textWrap: 'balance',
  },
  h2: {
    margin: 0,
    fontSize: '19px',
    lineHeight: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
  },
  body: {margin: 0, fontSize: '15px', lineHeight: '21px'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  list: {listStyleType: 'none', margin: 0, padding: 0},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  round: {width: '44px', height: '44px', flexShrink: 0},
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
  undo: {
    position: 'absolute',
    insetInline: '16px',
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '52px',
    paddingInlineStart: '18px',
    paddingInlineEnd: '6px',
    borderRadius: '26px',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-surface)',
    boxShadow: 'var(--shadow-high)',
    fontSize: '15px',
    lineHeight: '20px',
  },
  undoButton: {
    minHeight: '44px',
    paddingInline: '14px',
    fontSize: '15px',
    fontWeight: 700,
  },
});

const s = stylex.create({
  reading: {
    margin: 0,
    fontSize: '52px',
    lineHeight: '56px',
    fontWeight: 700,
    letterSpacing: '-0.035em',
    fontVariantNumeric: 'tabular-nums',
  },
  over: {
    marginInline: '10px',
    fontSize: '20px',
    fontWeight: 500,
    letterSpacing: 0,
    color: 'var(--color-text-secondary)',
  },
  zone: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: 0,
    marginBlockStart: '4px',
    fontSize: '17px',
    lineHeight: '24px',
    fontWeight: 600,
  },
  dot: {width: '12px', height: '12px', flexShrink: 0, borderRadius: '6px'},
  chart: {
    display: 'block',
    width: '100%',
    marginBlockStart: '16px',
    touchAction: 'pan-y',
    cursor: 'crosshair',
    borderRadius: '14px',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '3px',
  },
  textButton: {height: '44px', marginInlineEnd: '-12px'},
  section: {marginBlockStart: '24px'},
  change: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    marginBlockStart: '12px',
  },
  side: {
    paddingInline: '16px',
    paddingBlock: '12px',
    borderRadius: '18px',
    backgroundColor: 'var(--color-accent-muted)',
  },
  sideFigure: {
    display: 'block',
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  },
  item: {
    display: 'grid',
    gridTemplateColumns: '12px 78px 1fr auto',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    minHeight: '62px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  figure: {
    fontSize: '18px',
    lineHeight: '24px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  again: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'start',
    gap: '10px',
    marginBlockEnd: '16px',
    padding: '16px',
    borderRadius: '18px',
    backgroundColor: 'var(--stage2-soft)',
  },
  map: {
    display: 'block',
    width: '100%',
    touchAction: 'none',
    cursor: 'crosshair',
  },
  steppers: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px'},
  stepper: {
    display: 'grid',
    gridTemplateColumns: '44px 1fr 44px',
    alignItems: 'center',
    textAlign: 'center',
    borderRadius: '24px',
    backgroundColor: 'var(--color-accent-muted)',
    paddingBlock: '4px',
    paddingInline: '4px',
  },
  stepFigure: {
    display: 'block',
    fontSize: '26px',
    lineHeight: '28px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  stepName: {display: 'block', fontSize: '12px', lineHeight: '16px'},
});

/** What just happened, with one way back. Leaves by itself after six seconds. */
function UndoBar({
  notice,
  bottom,
  onUndo,
  onDone,
}: {
  notice: {id: number; text: string} | null;
  bottom: number;
  onUndo: () => void;
  onDone: () => void;
}) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => done.current(), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <div role="status">
      {notice && (
        <div {...stylex.props(shell.undo)} style={{bottom}}>
          <span {...stylex.props(shell.grow)}>{notice.text}</span>
          <button type="button" onClick={onUndo} {...stylex.props(shell.tap, shell.undoButton)}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

// ============= PAGE =============

export default function MobileBpTrendLog() {
  const [readings, setReadings] = useState(START);
  const [focusId, setFocusId] = useState(24);
  const [sheet, setSheet] = useState<'add' | 'reading' | null>(null);
  const [draft, setDraft] = useState({sys: 126, dia: 79});
  const [needsAgain, setNeedsAgain] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [notice, setNotice] = useState<{id: number; text: string; back: Reading[]} | null>(null);

  const latest = readings[readings.length - 1];
  const focus = readings.find(each => each.id === focusId) ?? latest;
  const zone = zoneOf(focus.sys, focus.dia);
  const before = average(readings.filter(each => each.day < MED_DAY));
  const after = average(readings.filter(each => each.day >= MED_DAY));
  const drop = before && after ? before.sys - after.sys : 0;
  const newestFirst = [...readings].reverse();
  const shown = showsAll ? newestFirst : newestFirst.slice(0, 6);
  const draftZone = zoneOf(draft.sys, draft.dia);

  const change = (next: Reading[], text: string) => {
    setNotice(old => ({id: (old?.id ?? 0) + 1, text, back: readings}));
    setReadings(next);
  };
  const startAdding = () => {
    setDraft({sys: latest.sys, dia: latest.dia});
    setSheet('add');
  };
  const save = () => {
    const id = Math.max(...readings.map(each => each.id)) + 1;
    change(
      [...readings, {id, day: TODAY, hour: 18, time: '6:00 PM', ...draft, how: 'Seated, left arm'}],
      'Reading saved',
    );
    setFocusId(id);
    setNeedsAgain(draftZone === 'stage2' || draftZone === 'crisis');
    setSheet(null);
  };
  const copy = () => {
    const text = [
      \`Blood pressure, June 5 to July 4, \${readings.length} readings\`,
      before && \`Before Lisinopril: \${before.sys}/\${before.dia}\`,
      after && \`Since June 20: \${after.sys}/\${after.dia}\`,
      ...readings.map(
        each => \`\${dateOf(each.day)} \${each.time}: \${each.sys}/\${each.dia}, \${each.how}\`,
      ),
    ]
      .filter(Boolean)
      .join('\\n');
    navigator.clipboard?.writeText(text).then(
      () => setIsCopied(true),
      () => setIsCopied(false),
    );
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main {...stylex.props(shell.scroll)}>
          <div {...stylex.props(shell.header)} style={{paddingInline: 0}}>
            <span {...stylex.props(shell.grow, shell.strong)}>
              {dateOf(focus.day)}, {focus.time}
            </span>
            {focus.id !== latest.id && (
              <Button
                label="Latest"
                variant="ghost"
                xstyle={s.textButton}
                onClick={() => setFocusId(latest.id)}
              />
            )}
          </div>

          {needsAgain && (
            <div role="alert" {...stylex.props(s.again)}>
              <p {...stylex.props(shell.body)}>
                That one is high. Sit quietly for five minutes, then measure again.
              </p>
              <Button
                label="Measure again"
                variant="primary"
                xstyle={shell.cta}
                onClick={() => {
                  setNeedsAgain(false);
                  startAdding();
                }}
              />
            </div>
          )}

          <Heading level={1} xstyle={s.reading}>
            {focus.sys}
            <span {...stylex.props(s.over)}>over</span>
            {focus.dia}
          </Heading>
          <p aria-live="polite" {...stylex.props(s.zone)}>
            <span {...stylex.props(s.dot)} style={{backgroundColor: \`var(--\${zone})\`}} />
            {ZONES[zone].name}
          </p>

          <MonthChart readings={readings} focus={focus} onFocus={setFocusId} />
          <p {...stylex.props(shell.note)}>The line is your seven day average.</p>

          {before && after && (
            <section {...stylex.props(s.section)}>
              <Heading level={2} xstyle={shell.h2}>
                {drop > 0
                  ? \`\${drop} points lower since Lisinopril\`
                  : drop === 0
                    ? 'No change since Lisinopril'
                    : \`\${-drop} points higher since Lisinopril\`}
              </Heading>
              <div {...stylex.props(s.change)}>
                <div {...stylex.props(s.side)}>
                  <span {...stylex.props(shell.note)}>Before June 20</span>
                  <span {...stylex.props(s.sideFigure)}>
                    {before.sys}/{before.dia}
                  </span>
                </div>
                <div {...stylex.props(s.side)}>
                  <span {...stylex.props(shell.note)}>Since then</span>
                  <span {...stylex.props(s.sideFigure)}>
                    {after.sys}/{after.dia}
                  </span>
                </div>
              </div>
            </section>
          )}

          <section {...stylex.props(s.section)}>
            <Heading level={2} xstyle={shell.h2}>
              Readings
            </Heading>
            <ul {...stylex.props(shell.list)}>
              {shown.map(each => (
                <li key={each.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusId(each.id);
                      setSheet('reading');
                    }}
                    {...stylex.props(shell.tap, s.item)}>
                    <span
                      {...stylex.props(s.dot)}
                      style={{backgroundColor: \`var(--\${zoneOf(each.sys, each.dia)})\`}}
                    />
                    <span {...stylex.props(s.figure)}>
                      {each.sys}/{each.dia}
                    </span>
                    <span style={{minWidth: 0}}>
                      <span {...stylex.props(shell.body, shell.clip)}>
                        {ZONES[zoneOf(each.sys, each.dia)].name}
                      </span>
                      <span {...stylex.props(shell.note, shell.clip)}>{each.how}</span>
                    </span>
                    <span {...stylex.props(shell.note)}>{dateOf(each.day)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {readings.length > 6 && (
              <Button
                label={showsAll ? 'Show fewer' : \`Show all \${readings.length}\`}
                variant="ghost"
                width="100%"
                xstyle={shell.cta}
                onClick={() => setShowsAll(now => !now)}
              />
            )}
            <Button
              label={isCopied ? 'Copied' : 'Copy for my doctor'}
              variant="secondary"
              width="100%"
              icon={<Icon icon={isCopied ? CheckIcon : CopyIcon} size="sm" />}
              xstyle={shell.cta}
              style={{marginBlockStart: 8}}
              onClick={copy}
            />
          </section>
        </main>

        <footer {...stylex.props(shell.dock)}>
          <Button
            label="Add a reading"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={startAdding}
          />
        </footer>
        <UndoBar
          notice={notice}
          bottom={98}
          onUndo={() => {
            if (notice) setReadings(notice.back);
            setNeedsAgain(false);
            setNotice(null);
          }}
          onDone={() => setNotice(null)}
        />
      </div>

      <BottomSheet
        isOpen={sheet === 'add'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Add a reading"
        height="hug"
        padding={5}
        purpose="form"
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {ZONES[draftZone].name}
            </Heading>
            <p {...stylex.props(shell.note)}>{ZONES[draftZone].says}</p>
          </div>
          <ZoneMap
            sys={draft.sys}
            dia={draft.dia}
            before={readings}
            onChange={(sys, dia) => setDraft({sys, dia})}
          />
          <div {...stylex.props(s.steppers)}>
            {(
              [
                ['sys', 'Systolic', SYS],
                ['dia', 'Diastolic', DIA],
              ] as const
            ).map(([part, name, range]) => (
              <div key={part} role="group" aria-label={name} {...stylex.props(s.stepper)}>
                <IconButton
                  label={\`\${name} down\`}
                  variant="ghost"
                  icon={<Icon icon={MinusIcon} size="md" />}
                  isDisabled={draft[part] <= range[0]}
                  onClick={() => setDraft(all => ({...all, [part]: clampTo(all[part] - 1, range)}))}
                  xstyle={shell.round}
                />
                <span aria-live="polite">
                  <span {...stylex.props(s.stepFigure)}>{draft[part]}</span>
                  <span {...stylex.props(s.stepName)}>{name}</span>
                </span>
                <IconButton
                  label={\`\${name} up\`}
                  variant="ghost"
                  icon={<Icon icon={PlusIcon} size="md" />}
                  isDisabled={draft[part] >= range[1]}
                  onClick={() => setDraft(all => ({...all, [part]: clampTo(all[part] + 1, range)}))}
                  xstyle={shell.round}
                />
              </div>
            ))}
          </div>
          {draftZone === 'crisis' && (
            <p role="alert" {...stylex.props(shell.body)}>
              <strong>Call 911</strong> if you also have chest pain, trouble breathing, weakness or
              trouble speaking.
            </p>
          )}
          <Button label="Save" variant="primary" width="100%" xstyle={shell.cta} onClick={save} />
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={sheet === 'reading'}
        onOpenChange={isOpen => !isOpen && setSheet(null)}
        label="Reading"
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.title}>
              {focus.sys} over {focus.dia}
            </Heading>
            <p {...stylex.props(shell.note)}>
              {dateOf(focus.day)}, {focus.time}. {focus.how}.
            </p>
          </div>
          <p {...stylex.props(shell.body)}>
            {ZONES[zone].name}. {ZONES[zone].says}
          </p>
          <Button
            label="Delete reading"
            variant="destructive"
            width="100%"
            xstyle={shell.cta}
            isDisabled={readings.length === 1}
            onClick={() => {
              const next = readings.filter(each => each.id !== focus.id);
              change(next, 'Reading deleted');
              setFocusId(next[next.length - 1].id);
              setSheet(null);
            }}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};