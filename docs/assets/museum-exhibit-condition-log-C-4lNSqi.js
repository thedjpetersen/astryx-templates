var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Museum Exhibit Condition Log — a conservator checks each piece of glass
 * before it travels: look closely, mark what changed, grade it, sign.
 *
 * Frame: LayoutHeader (mark, exhibition, progress) | LayoutPanel 272: the
 * objects | LayoutContent: the piece on its stage with numbered marks, then the
 * case climate | LayoutPanel 384: marks, grade, sign-off, past checks.
 *
 * Clicking the piece drops a mark; every mark must be looked at and a grade
 * chosen before the check can be signed. Signing updates the object list, the
 * history, and the header count.
 *
 * Responsive contract:
 * - >=1200px: three columns.
 * - <1200px: objects become a scrolling strip and the log follows the stage in
 *   one column.
 * - <=640px: the gauges sit two-up above the humidity chart.
 *
 * Container policy: the stage is a full-bleed surface; lists are plain rows.
 *
 * Fixture policy: eight invented Venetian pieces drawn as SVG from turned
 * profiles, two weeks of humidity, today fixed at June 12, 2026.
 */

import {useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckIcon, PlusIcon} from 'lucide-react';

// ============= MODEL =============

type Grade = 'A' | 'B' | 'C' | 'D';
const GRADES: {id: Grade; meaning: string}[] = [
  {id: 'A', meaning: 'Sound. Safe to travel.'},
  {id: 'B', meaning: 'Old wear, stable. Safe to travel.'},
  {id: 'C', meaning: 'Needs treatment before it travels.'},
  {id: 'D', meaning: 'Unstable. Keep it in its case.'},
];

type Finding = 'unseen' | 'same' | 'worse' | 'new';
const KINDS = ['Chip', 'Crack', 'Clouding', 'Scratch', 'Residue', 'Old repair'];

interface Mark {
  id: string;
  /** Position on the 400 by 480 drawing. */
  x: number;
  y: number;
  kind: string;
  note: string;
  finding: Finding;
}

interface PastCheck {
  date: string;
  by: string;
  grade: Grade;
}

type Decor = 'gilt' | 'filigree' | 'enamel' | 'marble' | 'threads' | 'serpent' | 'engraved' | 'plain';

interface Piece {
  id: string;
  name: string;
  made: string;
  accession: string;
  caseId: CaseId;
  daysSince: number;
  checks: PastCheck[];
  marks: Mark[];
  /** Turned profile as [height, radius] pairs, top to bottom. */
  profile: [number, number][];
  /** Shadow, body, and light colours of the glass. */
  glass: [string, string, string];
  opacity: number;
  decor: Decor;
  extra?: 'ewer' | 'dish';
  /** Where an old repair glows under ultraviolet. */
  repair?: [number, number, number, number];
}

type CaseId = 'C1' | 'C2' | 'C3';

const PIECES: Piece[] = [
  {
    id: 'goblet', name: 'Ruby goblet', made: 'Murano, about 1550', accession: '1978.4.61', caseId: 'C2', daysSince: 39,
    checks: [{date: 'May 4', by: 'R. Tan', grade: 'B'}, {date: 'January 19', by: 'R. Tan', grade: 'B'}, {date: 'August 2025', by: 'M. Ferro', grade: 'A'}],
    marks: [
      {id: 'g1', x: 262, y: 84, kind: 'Chip', note: '2 mm, on the rim. Edge is worn smooth.', finding: 'unseen'},
      {id: 'g2', x: 168, y: 176, kind: 'Scratch', note: 'Fine, 11 mm, runs down from the gilding.', finding: 'unseen'},
      {id: 'g3', x: 196, y: 318, kind: 'Old repair', note: 'Stem rejoined, 1931. Adhesive has yellowed.', finding: 'unseen'},
    ],
    profile: [[72, 90], [130, 94], [186, 76], [226, 34], [244, 14], [262, 24], [280, 13], [340, 11], [370, 14], [390, 44], [402, 86], [410, 90]],
    glass: ['#5E0F1D', '#A8213A', '#F08C98'], opacity: 0.86, decor: 'gilt', repair: [200, 316, 18, 16],
  },
  {
    id: 'ewer', name: 'Blue ewer', made: 'Venice, about 1600', accession: '1978.4.66', caseId: 'C2', daysSince: 37,
    checks: [{date: 'May 6', by: 'M. Ferro', grade: 'B'}, {date: 'January 20', by: 'R. Tan', grade: 'B'}],
    marks: [
      {id: 'e1', x: 296, y: 170, kind: 'Crack', note: '6 mm, where the handle meets the neck.', finding: 'unseen'},
      {id: 'e2', x: 176, y: 300, kind: 'Clouding', note: 'Faint bloom low on the belly.', finding: 'unseen'},
    ],
    profile: [[84, 34], [120, 22], [168, 27], [214, 74], [272, 94], [328, 74], [364, 28], [380, 22], [398, 60], [408, 64]],
    glass: ['#0C2C6B', '#1E55B8', '#8FC0FF'], opacity: 0.88, decor: 'threads', extra: 'ewer', repair: [292, 172, 14, 12],
  },
  {
    id: 'flask', name: 'Filigree flask', made: 'Murano, about 1580', accession: '1981.12.3', caseId: 'C1', daysSince: 13,
    checks: [{date: 'May 30', by: 'R. Tan', grade: 'A'}, {date: 'February 11', by: 'R. Tan', grade: 'A'}],
    marks: [{id: 'f1', x: 238, y: 350, kind: 'Residue', note: 'Old label glue near the base.', finding: 'unseen'}],
    profile: [[66, 18], [78, 22], [90, 13], [176, 15], [212, 44], [262, 98], [318, 110], [368, 88], [398, 62], [408, 64]],
    glass: ['#5F7D90', '#A9C1CF', '#EEF6FA'], opacity: 0.82, decor: 'filigree',
  },
  {
    id: 'tazza', name: 'Clear tazza', made: 'Venice, about 1620', accession: '1984.2.19', caseId: 'C1', daysSince: 15,
    checks: [{date: 'May 28', by: 'M. Ferro', grade: 'A'}, {date: 'February 9', by: 'R. Tan', grade: 'A'}],
    marks: [],
    profile: [[152, 142], [166, 139], [190, 110], [212, 50], [226, 16], [244, 27], [262, 14], [330, 12], [372, 18], [394, 60], [404, 84], [410, 86]],
    glass: ['#56797F', '#A3C4C8', '#F0FAFA'], opacity: 0.76, decor: 'gilt',
  },
  {
    id: 'beaker', name: 'Milk glass beaker', made: 'Murano, about 1730', accession: '1992.7.8', caseId: 'C3', daysSince: 11,
    checks: [{date: 'June 1', by: 'R. Tan', grade: 'B'}, {date: 'February 20', by: 'M. Ferro', grade: 'B'}],
    marks: [{id: 'b1', x: 216, y: 232, kind: 'Scratch', note: 'Enamel worn on the largest flower.', finding: 'unseen'}],
    profile: [[104, 82], [200, 75], [330, 64], [392, 61], [404, 66], [410, 66]],
    glass: ['#C9C3B6', '#F1EDE3', '#FFFFFF'], opacity: 1, decor: 'enamel',
  },
  {
    id: 'serpent', name: 'Serpent goblet', made: 'Venice, about 1650', accession: '2003.5.1', caseId: 'C3', daysSince: 43,
    checks: [{date: 'April 30', by: 'R. Tan', grade: 'C'}, {date: 'January 8', by: 'M. Ferro', grade: 'B'}],
    marks: [
      {id: 's1', x: 140, y: 246, kind: 'Crack', note: '9 mm, across the left coil. Watch this one.', finding: 'unseen'},
      {id: 's2', x: 236, y: 134, kind: 'Clouding', note: 'Light haze inside the bowl.', finding: 'unseen'},
    ],
    profile: [[66, 66], [120, 80], [164, 62], [194, 18], [206, 10], [300, 8], [360, 10], [388, 40], [402, 78], [410, 82]],
    glass: ['#5C7A72', '#A9C6BC', '#F1FAF6'], opacity: 0.76, decor: 'serpent', repair: [140, 246, 16, 14],
  },
  {
    id: 'vase', name: 'Chalcedony vase', made: 'Murano, about 1510', accession: '1967.1.44', caseId: 'C1', daysSince: 17,
    checks: [{date: 'May 26', by: 'R. Tan', grade: 'A'}, {date: 'February 6', by: 'R. Tan', grade: 'A'}],
    marks: [{id: 'v1', x: 164, y: 116, kind: 'Chip', note: '1 mm, under the lip.', finding: 'unseen'}],
    profile: [[84, 56], [98, 62], [112, 45], [150, 41], [202, 88], [270, 106], [340, 80], [384, 45], [400, 56], [408, 58]],
    glass: ['#3B1F12', '#8A4B24', '#E0A766'], opacity: 1, decor: 'marble',
  },
  {
    id: 'dish', name: 'Engraved dish', made: 'Murano, about 1560', accession: '1978.4.70', caseId: 'C2', daysSince: 12,
    checks: [{date: 'May 31', by: 'M. Ferro', grade: 'A'}, {date: 'February 12', by: 'R. Tan', grade: 'A'}],
    marks: [{id: 'd1', x: 300, y: 150, kind: 'Scratch', note: 'Two light lines beside the engraving.', finding: 'unseen'}],
    profile: [], glass: ['#4E8A7A', '#9FD0C0', '#F2FFFB'], opacity: 0.8, decor: 'engraved', extra: 'dish',
  },
];

interface CaseClimate {
  name: string;
  /** Relative humidity twice a day, May 30 to June 12. */
  humidity: number[];
  lux: number;
}

const SAFE_LOW = 45;
const SAFE_HIGH = 55;
const LUX_LIMIT = 50;
const CLIMATE: Record<CaseId, CaseClimate> = {
  C1: {name: 'Case 1', lux: 41, humidity: [50, 51, 50, 49, 50, 51, 52, 51, 50, 49, 48, 49, 50, 50, 51, 52, 51, 50, 50, 49, 50, 51, 50, 50, 49, 50, 51, 50]},
  C2: {name: 'Case 2', lux: 46, humidity: [50, 50, 49, 50, 51, 50, 51, 52, 51, 50, 51, 52, 52, 53, 52, 54, 58, 62, 63, 61, 57, 55, 54, 53, 53, 52, 53, 52]},
  C3: {name: 'Case 3', lux: 57, humidity: [48, 47, 48, 49, 48, 47, 47, 46, 44, 42, 41, 43, 46, 47, 48, 48, 49, 48, 49, 50, 49, 48, 49, 50, 49, 49, 48, 49]},
};
const CAUSES = ['Case left open', 'Silica gel ran out', 'Room air handling', 'Sensor fault'];

function dayLabel(index: number): string {
  const day = 30 + Math.floor(index / 2);
  return day > 31 ? \`June \${day - 31}\` : \`May \${day}\`;
}
/** Run of readings outside the safe band. */
function excursionOf(climate: CaseClimate): {from: number; to: number; peak: number; isHigh: boolean} | null {
  const out = climate.humidity.map(value => value > SAFE_HIGH || value < SAFE_LOW);
  const from = out.indexOf(true);
  if (from < 0) return null;
  const to = out.lastIndexOf(true);
  const run = climate.humidity.slice(from, to + 1);
  const isHigh = Math.max(...run) > SAFE_HIGH;
  return {from, to, isHigh, peak: isHigh ? Math.max(...run) : Math.min(...run)};
}

// ============= STYLES =============

const COMPACT = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const brandVars = {
  '--mu-brand': 'light-dark(#9A1F36, #F08C9B)',
  '--mu-on-brand': 'light-dark(#FFFFFF, #34060F)',
  '--mu-stage-top': 'light-dark(#F8FAFC, #26272B)',
  '--mu-stage-floor': 'light-dark(#CCD6E1, #141517)',
  '--mu-worse': 'light-dark(#C4271F, #FF8B82)',
  '--mu-on-worse': 'light-dark(#FFFFFF, #3A0A07)',
  '--mu-safe': 'light-dark(#12803C, #5CD68A)',
  '--mu-safe-band': 'light-dark(#D8EEDF, #1F3A29)',
  '--mu-out-band': 'light-dark(#F6C9C5, #5A2724)',
  '--mu-track': 'light-dark(#DCE3EB, #34373C)',
} as CSSProperties;

const s = stylex.create({
  page: {height: '100dvh', width: '100%', overflow: 'hidden'},
  header: {display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', minHeight: 32},
  mark: {width: 28, height: 28, flexShrink: 0},
  title: {marginInlineEnd: 'auto', minWidth: 0},
  headerNote: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  },

  // ---- objects ----
  pieces: {
    listStyle: 'none',
    margin: 0,
    padding: 'var(--spacing-2)',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  strip: {
    flexDirection: 'row',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    gap: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-3)',
    borderBlockEndWidth: 1,
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  piece: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr) 24px',
    alignItems: 'center',
    columnGap: 'var(--spacing-3)',
    width: '100%',
    paddingBlock: 'var(--spacing-2)',
    paddingInline: 'var(--spacing-2)',
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: -2,
  },
  pieceOn: {
    backgroundColor: {default: 'var(--color-background-card)', ':hover': 'var(--color-background-card)'},
    boxShadow: '0 0 0 1px var(--color-border)',
  },
  pieceStrip: {width: 236, flexShrink: 0},
  thumb: {
    width: 48,
    height: 56,
    borderRadius: 'var(--radius-inner)',
    backgroundImage: 'linear-gradient(180deg, var(--mu-stage-top), var(--mu-stage-floor))',
    overflow: 'hidden',
  },
  art: {display: 'block', width: '100%', height: '100%', overflow: 'visible'},
  pieceName: {display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'},
  pieceNote: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  due: {color: 'var(--mu-worse)', fontWeight: 600},
  done: {color: 'var(--mu-safe)', fontWeight: 600},
  grade: {textAlign: 'center', fontSize: 15, fontWeight: 700},

  // ---- stage ----
  center: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  stage: {
    position: 'relative',
    flexGrow: 1,
    flexShrink: 0,
    minHeight: {default: 460, [COMPACT]: 420},
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: 'linear-gradient(180deg, var(--mu-stage-top) 0%, var(--mu-stage-top) 40%, var(--mu-stage-floor) 100%)',
    overflow: 'hidden',
  },
  stageUv: {backgroundImage: 'radial-gradient(90% 80% at 50% 45%, #2B1B66 0%, #120A33 60%, #0A0620 100%)'},
  stageTop: {
    position: 'absolute',
    insetInline: 'var(--spacing-4)',
    insetBlockStart: 'var(--spacing-4)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 2,
  },
  canvas: {
    position: 'relative',
    height: {default: 'min(68vh, 640px)', [COMPACT]: 400},
    aspectRatio: '400 / 480',
    cursor: 'crosshair',
  },
  artUv: {filter: 'saturate(0.35) brightness(0.62) hue-rotate(40deg)'},
  glow: {position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible'},
  pin: {
    position: 'absolute',
    width: 26,
    height: 26,
    marginInlineStart: -13,
    marginBlockStart: -13,
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-text-primary)',
    backgroundColor: 'var(--color-background-card)',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '1',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
    boxShadow: 'var(--shadow-med)',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 3,
    transitionProperty: 'transform',
    transitionDuration: {default: '140ms', [REDUCED]: '0ms'},
  },
  pinSeen: {borderColor: 'var(--mu-safe)'},
  pinWorse: {borderColor: 'var(--mu-worse)', backgroundColor: 'var(--mu-worse)', color: 'var(--mu-on-worse)'},
  pinOn: {transform: 'scale(1.25)'},
  pinDraft: {borderStyle: 'dashed', borderColor: 'var(--mu-worse)', cursor: 'move'},

  // ---- climate ----
  climate: {
    flexShrink: 0,
    display: 'grid',
    gridTemplateColumns: {default: '132px 132px minmax(0, 1fr)', [COMPACT]: '1fr 1fr'},
    columnGap: 'var(--spacing-5)',
    rowGap: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-4)',
    paddingInline: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'},
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
  dial: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  dialSvg: {display: 'block', width: 132, height: 78, overflow: 'visible'},
  dialTrack: {fill: 'none', stroke: 'var(--mu-track)', strokeWidth: 9, strokeLinecap: 'round'},
  dialSafe: {fill: 'none', stroke: 'var(--mu-safe)', strokeWidth: 9},
  dialSafeRound: {strokeLinecap: 'round'},
  dialNeedle: {
    stroke: 'var(--color-text-primary)',
    strokeWidth: 3.5,
    strokeLinecap: 'round',
    transformOrigin: '66px 66px',
    transformBox: 'view-box',
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', [REDUCED]: '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  },
  dialValue: {fontFamily: 'var(--font-family-heading)', fontSize: 22, fontWeight: 600, fill: 'var(--color-text-primary)'},
  dialValueOut: {fill: 'var(--mu-worse)'},
  dialLabel: {fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)', textAlign: 'center'},
  chart: {gridColumn: {default: 'auto', [COMPACT]: '1 / -1'}, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  chartHead: {display: 'flex', flexWrap: 'wrap', rowGap: 'var(--spacing-2)', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-3)', minHeight: 28},
  chartTitle: {fontSize: 14, lineHeight: '20px', fontWeight: 500, whiteSpace: 'nowrap'},
  chartOut: {color: 'var(--mu-worse)', fontWeight: 600},
  chartSvg: {display: 'block', width: '100%', height: 56, overflow: 'visible'},
  band: {fill: 'var(--mu-safe-band)'},
  outBand: {fill: 'var(--mu-out-band)'},
  outBandDone: {fill: 'var(--mu-track)'},
  humidityLine: {fill: 'none', stroke: 'var(--color-text-primary)', strokeWidth: 1.75, vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round'},
  axis: {display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: 'var(--color-text-secondary)'},

  // ---- log ----
  log: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-6)', padding: {default: 'var(--spacing-5)', [COMPACT]: 'var(--spacing-4)'}},
  objectName: {
    margin: 0,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 24,
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.015em',
  },
  note: {margin: 0, fontSize: 14, lineHeight: '20px', color: 'var(--color-text-secondary)'},
  sectionHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32},
  sectionTitle: {margin: 0, fontSize: 15, lineHeight: '24px', fontWeight: 600},
  marks: {listStyle: 'none', margin: 0, padding: 0},
  markRow: {
    display: 'grid',
    gridTemplateColumns: '26px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    paddingBlock: 'var(--spacing-3)',
    paddingInline: 'var(--spacing-2)',
    marginInline: 'calc(var(--spacing-2) * -1)',
    borderRadius: 'var(--radius-element)',
  },
  markRowOn: {backgroundColor: 'var(--color-background-card)', boxShadow: '0 0 0 1px var(--color-border)'},
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 'var(--radius-full)',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontSize: 13,
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  markText: {
    display: 'block',
    width: '100%',
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    borderRadius: 4,
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  markKind: {display: 'block', fontSize: 14, lineHeight: '24px', fontWeight: 600},
  answers: {display: 'flex', gap: 'var(--spacing-2)', marginBlockStart: 'var(--spacing-2)'},
  answer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: {default: 'transparent', ':hover': {default: 'transparent', [HOVER]: 'var(--color-overlay-hover)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  answerSame: {borderColor: 'var(--mu-safe)', color: 'var(--mu-safe)', fontWeight: 600},
  answerWorse: {borderColor: 'var(--mu-worse)', backgroundColor: 'var(--mu-worse)', color: 'var(--mu-on-worse)', fontWeight: 600},
  isNew: {fontSize: 13, fontWeight: 600, color: 'var(--mu-worse)', marginInlineStart: 6},
  draft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-3)',
    padding: 'var(--spacing-4)',
    marginBlockStart: 'var(--spacing-2)',
    borderRadius: 'var(--radius-container)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'var(--color-background-card)',
  },
  kinds: {display: 'flex', flexWrap: 'wrap', gap: 6},
  kindOn: {borderColor: 'transparent', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-on-accent)'},
  buttons: {display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-2)'},
  grades: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'var(--spacing-2)', marginBlock: 'var(--spacing-2)'},
  gradeButton: {
    height: 52,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {default: 'var(--color-background-card)', ':hover': {default: 'var(--color-background-card)', [HOVER]: 'var(--color-background-muted)'}},
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    fontWeight: 600,
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  gradeOn: {
    backgroundColor: {default: 'var(--mu-brand)', ':hover': 'var(--mu-brand)'},
    borderColor: 'transparent',
    color: 'var(--mu-on-brand)',
  },
  sign: {display: 'flex', flexDirection: 'column', gap: 'var(--spacing-2)'},
  history: {listStyle: 'none', margin: 0, padding: 0},
  past: {
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr) auto',
    columnGap: 'var(--spacing-3)',
    alignItems: 'center',
    minHeight: 40,
    fontSize: 14,
    borderBlockStartWidth: 1,
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: 'var(--color-border)',
  },
});

// ============= THE GLASS =============

const CX = 200;

/** Smooth, mirrored outline through the turned profile. */
function outline(profile: [number, number][]): string {
  const right = profile.map(([y, r]) => [CX + r, y]);
  const curve = (points: number[][]) => {
    let d = '';
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += \`C\${c1.map(n => n.toFixed(1)).join(' ')} \${c2.map(n => n.toFixed(1)).join(' ')} \${p2.join(' ')}\`;
    }
    return d;
  };
  const left = right.map(([x, y]) => [2 * CX - x, y]).reverse();
  const foot = profile[profile.length - 1];
  return \`M\${right[0].join(' ')}\${curve(right)}A\${foot[1]} \${(foot[1] * 0.1).toFixed(1)} 0 0 1 \${left[0].join(' ')}\${curve(left)}Z\`;
}
function radiusAt(profile: [number, number][], y: number): number {
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0] = profile[i];
    const [y1, r1] = profile[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}
/** Front half of a ring around the piece at a given height. */
function ring(profile: [number, number][], y: number): string {
  const r = radiusAt(profile, y) + 2;
  return \`M\${CX - r} \${y}A\${r} \${(r * 0.13).toFixed(1)} 0 0 0 \${CX + r} \${y}\`;
}

const GOLD = '#D9A441';

function Decoration({piece}: {piece: Piece}): ReactNode {
  const {profile, decor} = piece;
  const top = profile[0]?.[0] ?? 0;
  if (decor === 'gilt') {
    const y = top + 26;
    const r = radiusAt(profile, y);
    return (
      <g>
        <path d={ring(profile, top + 14)} fill="none" stroke={GOLD} strokeWidth="5" />
        <path d={ring(profile, top + 36)} fill="none" stroke={GOLD} strokeWidth="2" />
        {Array.from({length: 13}, (_, i) => {
          const t = (i - 6) / 6.5;
          return <circle key={i} cx={CX + r * t} cy={y + r * 0.13 * Math.sqrt(1 - t * t)} r={3.4 * Math.sqrt(1.1 - t * t * 0.8)} fill="#FBE7B2" />;
        })}
      </g>
    );
  }
  if (decor === 'threads') {
    return (
      <g fill="none" stroke="#DCEBFF" strokeOpacity="0.8">
        {[206, 218, 232, 248, 266, 284, 302, 318].map(y => (
          <path key={y} d={ring(profile, y)} strokeWidth="2" />
        ))}
        <path d={ring(profile, 126)} strokeWidth="4" stroke={GOLD} strokeOpacity="1" />
      </g>
    );
  }
  if (decor === 'filigree') {
    return (
      <g fill="none" stroke="#FFFFFF" strokeWidth="3">
        {Array.from({length: 17}, (_, i) => {
          const t = (i - 8) / 8;
          const x = Math.sin((t * Math.PI) / 2);
          const at = (y: number) => CX + x * radiusAt(profile, y);
          return (
            <path
              key={i}
              strokeOpacity={i % 2 === 0 ? 0.95 : 0.5}
              strokeWidth={i % 2 === 0 ? 3 : 1.5}
              d={\`M\${at(92)} 92L\${at(176)} 176C\${at(200)} 200 \${at(236)} 236 \${at(262)} 262S\${at(318)} 300 \${at(330)} 330S\${at(380)} 380 \${at(404)} 404\`}
            />
          );
        })}
      </g>
    );
  }
  if (decor === 'enamel') {
    const flower = (x: number, y: number, size: number, color: string) => (
      <g key={\`\${x}\`}>
        <path d={\`M\${x} \${y}q\${size * 0.4} \${size * 1.6} \${-size * 0.3} \${size * 3.4}\`} fill="none" stroke="#4C7A4A" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx={x + size * 0.7} cy={y + size * 2} rx={size * 0.55} ry={size * 0.24} fill="#5E9159" transform={\`rotate(-32 \${x + size * 0.7} \${y + size * 2})\`} />
        {Array.from({length: 6}, (_, i) => (
          <ellipse key={i} cx={x} cy={y - size * 0.55} rx={size * 0.34} ry={size * 0.52} fill={color} transform={\`rotate(\${i * 60} \${x} \${y})\`} />
        ))}
        <circle cx={x} cy={y} r={size * 0.28} fill={GOLD} />
      </g>
    );
    return (
      <g>
        <path d={ring(profile, 122)} fill="none" stroke="#2F5FA8" strokeWidth="5" />
        <path d={ring(profile, 372)} fill="none" stroke="#2F5FA8" strokeWidth="5" />
        {flower(204, 214, 32, '#C4405A')}
        {flower(156, 262, 19, '#3E6FB5')}
        {flower(246, 280, 17, '#D98A3A')}
      </g>
    );
  }
  if (decor === 'marble') {
    const bands = ['#E9C48F', '#2E1A10', '#5E7F78', '#D9A05C', '#24130B', '#B86A34', '#8FA79C'];
    return (
      <g fill="none">
        {bands.map((color, i) => {
          const y = 126 + i * 40;
          return (
            <path
              key={color}
              d={\`M80 \${y + 12}C130 \${y - 26} 150 \${y + 34} 196 \${y + 6}S262 \${y - 26} 330 \${y + 18}\`}
              stroke={color}
              strokeWidth={i % 2 === 0 ? 13 : 7}
              strokeOpacity="0.8"
            />
          );
        })}
      </g>
    );
  }
  return null;
}

function EngravedDish({id, piece}: {id: string; piece: Piece}) {
  return (
    <g>
      <ellipse cx="200" cy="424" rx="120" ry="9" fill="#000000" fillOpacity="0.14" />
      <circle cx="200" cy="244" r="170" fill={\`url(#\${id}g)\`} fillOpacity={piece.opacity} />
      <circle cx="200" cy="244" r="167" fill="none" stroke={GOLD} strokeWidth="5" />
      <circle cx="200" cy="244" r="118" fill="none" stroke={piece.glass[0]} strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="200" cy="244" r="112" fill={piece.glass[2]} fillOpacity="0.22" />
      <g fill="none" stroke="#FFFFFF" strokeOpacity="0.95" strokeWidth="2.2" strokeLinecap="round">
        {Array.from({length: 16}, (_, i) => (
          <g key={i} transform={\`rotate(\${i * 22.5} 200 244)\`}>
            <path d="M200 98C188 110 188 118 200 128C212 118 212 110 200 98Z" />
            <path d="M176 116q10 14 24 12" />
          </g>
        ))}
        {Array.from({length: 8}, (_, i) => (
          <path key={i} d="M200 244C182 214 182 188 200 164C218 188 218 214 200 244Z" transform={\`rotate(\${i * 45} 200 244)\`} />
        ))}
        <circle cx="200" cy="244" r="12" />
      </g>
      <path d="M92 150A146 146 0 0 1 186 100" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

/** One piece of glass, drawn from its profile. */
function Glass({piece}: {piece: Piece}) {
  const id = \`mu\${useId().replace(/[^a-zA-Z0-9]/g, '')}\`;
  const [dark, body, light] = piece.glass;
  const isDish = piece.extra === 'dish';
  const shape = isDish ? '' : outline(piece.profile);
  const [top, topR] = piece.profile[0] ?? [0, 0];
  const footR = piece.profile[piece.profile.length - 1]?.[1] ?? 0;
  // The bowl is the widest part of the upper half; its highlight follows it.
  const upper = piece.profile.filter(([y]) => y < 330);
  const [bellyY, bellyR] = upper.reduce((a, b) => (b[1] >= a[1] ? b : a), [0, 0]);
  return (
    <svg viewBox="0 0 400 480" aria-hidden="true" {...stylex.props(s.art)}>
      <defs>
        <linearGradient id={\`\${id}g\`} x1="0" x2="1" y1="0" y2={isDish ? 1 : 0}>
          <stop offset="0" stopColor={dark} />
          <stop offset="0.24" stopColor={light} />
          <stop offset="0.5" stopColor={body} />
          <stop offset="0.8" stopColor={body} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        {!isDish && (
          <clipPath id={\`\${id}c\`}>
            <path d={shape} />
          </clipPath>
        )}
      </defs>
      {isDish ? (
        <EngravedDish id={id} piece={piece} />
      ) : (
        <>
          <ellipse cx={CX} cy={416} rx={footR * 1.25} ry={9} fill="#000000" fillOpacity="0.16" />
          {piece.extra === 'ewer' && (
            <g fill="none" stroke={body} strokeLinecap="round">
              <path d="M226 100C306 84 318 180 284 232" strokeWidth="12" />
              <path d="M228 97C300 84 312 172 281 228" stroke={light} strokeOpacity="0.7" strokeWidth="3" />
              <path d="M122 254C84 236 104 168 74 132" strokeWidth="15" />
              <path d="M118 246C88 230 104 172 77 138" stroke={light} strokeOpacity="0.7" strokeWidth="3" />
            </g>
          )}
          {piece.decor === 'serpent' && (
            <g fill="none" strokeLinecap="round">
              <path d="M200 208C120 196 112 268 160 276S196 330 200 344" stroke="#2C62B8" strokeWidth="11" />
              <path d="M200 208C280 196 288 268 240 276S204 330 200 344" stroke="#2C62B8" strokeWidth="11" />
              <path d="M200 208C120 196 112 268 160 276S196 330 200 344" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="3" strokeDasharray="7 7" />
              <path d="M200 208C280 196 288 268 240 276S204 330 200 344" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="3" strokeDasharray="7 7" />
              <circle cx="152" cy="277" r="7" fill="#C4405A" />
              <circle cx="248" cy="277" r="7" fill="#C4405A" />
            </g>
          )}
          <ellipse cx={CX} cy={top} rx={topR} ry={topR * 0.13} fill={dark} fillOpacity={piece.opacity * 0.75} />
          <path d={shape} fill={\`url(#\${id}g)\`} fillOpacity={piece.opacity} />
          <g clipPath={\`url(#\${id}c)\`}>
            <Decoration piece={piece} />
            <path
              d={\`M\${CX - bellyR * 0.66} \${bellyY - 44}Q\${CX - bellyR * 0.78} \${bellyY} \${CX - bellyR * 0.56} \${bellyY + 38}\`}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.6"
              strokeWidth="11"
              strokeLinecap="round"
            />
          </g>
          <path d={shape} fill="none" stroke={dark} strokeOpacity="0.4" strokeWidth="1.5" />
          <ellipse cx={CX} cy={top} rx={topR} ry={topR * 0.13} fill="none" stroke={piece.decor === 'gilt' ? GOLD : light} strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

// ============= CLIMATE =============

function arcPoint(share: number): string {
  const angle = Math.PI * (1 - share);
  return \`\${(66 + 54 * Math.cos(angle)).toFixed(2)} \${(66 - 54 * Math.sin(angle)).toFixed(2)}\`;
}
function arcPath(from: number, to: number): string {
  return \`M\${arcPoint(from)}A54 54 0 0 1 \${arcPoint(to)}\`;
}

interface DialProps {
  label: string;
  value: number;
  unit: string;
  scale: [number, number];
  safe: [number, number];
}

function Dial({label, value, unit, scale, safe}: DialProps) {
  const share = (n: number) => Math.min(1, Math.max(0, (n - scale[0]) / (scale[1] - scale[0])));
  const isOut = value < safe[0] || value > safe[1];
  return (
    <div {...stylex.props(s.dial)}>
      <svg viewBox="0 0 132 78" role="img" aria-label={\`\${label} \${value}\${unit}\`} {...stylex.props(s.dialSvg)}>
        <path d={arcPath(0, 1)} {...stylex.props(s.dialTrack)} />
        <path d={arcPath(share(safe[0]), share(safe[1]))} {...stylex.props(s.dialSafe, safe[0] === scale[0] && s.dialSafeRound)} />
        <line x1="4" y1="66" x2="20" y2="66" style={{transform: \`rotate(\${share(value) * 180}deg)\`}} {...stylex.props(s.dialNeedle)} />
        <text x="66" y="66" textAnchor="middle" {...stylex.props(s.dialValue, isOut && s.dialValueOut)}>
          {value}
          {unit}
        </text>
      </svg>
      <span {...stylex.props(s.dialLabel)}>{label}</span>
    </div>
  );
}

interface ClimateProps {
  caseId: CaseId;
  cause: string | undefined;
  onCause: (cause: string) => void;
}

function Climate({caseId, cause, onCause}: ClimateProps) {
  const climate = CLIMATE[caseId];
  const excursion = excursionOf(climate);
  const last = climate.humidity.length - 1;
  const y = (value: number) => ((68 - value) / 32) * 56;
  const line = climate.humidity.map((value, i) => \`\${i === 0 ? 'M' : 'L'}\${(i / last) * 100} \${y(value).toFixed(1)}\`).join('');
  return (
    <section aria-label={\`\${climate.name} climate\`} {...stylex.props(s.climate)}>
      <Dial label="Humidity" value={climate.humidity[last]} unit="%" scale={[30, 70]} safe={[SAFE_LOW, SAFE_HIGH]} />
      <Dial label={\`Light, limit \${LUX_LIMIT} lux\`} value={climate.lux} unit="" scale={[0, 100]} safe={[0, LUX_LIMIT]} />
      <div {...stylex.props(s.chart)}>
        <div {...stylex.props(s.chartHead)}>
          <span {...stylex.props(s.chartTitle)}>
            {climate.name}{' '}
            {excursion ? (
              <span {...stylex.props(!cause && s.chartOut)}>
                {excursion.isHigh ? 'rose' : 'fell'} to {excursion.peak}% on {dayLabel(excursion.from)}
              </span>
            ) : (
              'held steady for two weeks'
            )}
          </span>
          {excursion && (
            <Selector
              label="Cause"
              isLabelHidden
              size="sm"
              width={168}
              placeholder="Log the cause"
              value={cause}
              onChange={onCause}
              options={CAUSES.map(item => ({value: item, label: item}))}
            />
          )}
        </div>
        <svg viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true" {...stylex.props(s.chartSvg)}>
          <rect x="0" width="100" y={y(SAFE_HIGH)} height={y(SAFE_LOW) - y(SAFE_HIGH)} {...stylex.props(s.band)} />
          {excursion && (
            <rect
              x={((excursion.from - 0.5) / last) * 100}
              width={((excursion.to - excursion.from + 1) / last) * 100}
              y={0}
              height={56}
              {...stylex.props(s.outBand, Boolean(cause) && s.outBandDone)}
            />
          )}
          <path d={line} {...stylex.props(s.humidityLine)} />
        </svg>
        <div aria-hidden="true" {...stylex.props(s.axis)}>
          <span>May 30</span>
          <span>Safe from {SAFE_LOW} to {SAFE_HIGH}%</span>
          <span>Today</span>
        </div>
      </div>
    </section>
  );
}

// ============= LOG =============

interface Draft {
  x: number;
  y: number;
  kind: string;
  note: string;
}

interface LogProps {
  piece: Piece;
  selected: string | null;
  draft: Draft | null;
  grade: Grade | null;
  onSelect: (id: string) => void;
  onFinding: (id: string, finding: Finding) => void;
  onAdd: () => void;
  onDraft: (draft: Draft | null) => void;
  onSaveDraft: () => void;
  onGrade: (grade: Grade) => void;
  onSign: () => void;
}

function Log({piece, selected, draft, grade, onSelect, onFinding, onAdd, onDraft, onSaveDraft, onGrade, onSign}: LogProps) {
  const unseen = piece.marks.filter(mark => mark.finding === 'unseen').length;
  const isSigned = piece.daysSince === 0;
  const blocker =
    unseen > 0 ? \`Look at \${unseen} more \${unseen === 1 ? 'mark' : 'marks'} to sign\` : grade === null ? 'Choose a grade to sign' : '';
  return (
    <div {...stylex.props(s.log)}>
      <div>
        <h2 {...stylex.props(s.objectName)}>{piece.name}</h2>
        <p {...stylex.props(s.note)}>
          {piece.made}. No. {piece.accession}
        </p>
      </div>

      <section aria-label="Marks">
        <div {...stylex.props(s.sectionHead)}>
          <h3 {...stylex.props(s.sectionTitle)}>Marks</h3>
          {!draft && <Button label="Add mark" size="sm" icon={<Icon icon={PlusIcon} size="xsm" color="inherit" />} onClick={onAdd} />}
        </div>
        {piece.marks.length === 0 && !draft && <p {...stylex.props(s.note)}>None yet. Click the piece where you see something.</p>}
        <ul {...stylex.props(s.marks)}>
          {piece.marks.map((mark, index) => (
            <li key={mark.id} {...stylex.props(s.markRow, selected === mark.id && s.markRowOn)}>
              <span aria-hidden="true" {...stylex.props(s.badge, mark.finding === 'same' && s.pinSeen, (mark.finding === 'worse' || mark.finding === 'new') && s.pinWorse)}>
                {index + 1}
              </span>
              <div>
                <button type="button" onClick={() => onSelect(mark.id)} {...stylex.props(s.markText)}>
                  <span {...stylex.props(s.markKind)}>
                    {mark.kind}
                    {mark.finding === 'new' && <span {...stylex.props(s.isNew)}>New today</span>}
                  </span>
                  <span {...stylex.props(s.note)}>{mark.note}</span>
                </button>
                {mark.finding !== 'new' && (
                  <div role="group" aria-label={\`\${mark.kind} since last check\`} {...stylex.props(s.answers)}>
                    <button
                      type="button"
                      aria-pressed={mark.finding === 'same'}
                      onClick={() => onFinding(mark.id, 'same')}
                      {...stylex.props(s.answer, mark.finding === 'same' && s.answerSame)}>
                      {mark.finding === 'same' && <CheckIcon size={14} strokeWidth={3} aria-hidden="true" />}
                      Same
                    </button>
                    <button
                      type="button"
                      aria-pressed={mark.finding === 'worse'}
                      onClick={() => onFinding(mark.id, 'worse')}
                      {...stylex.props(s.answer, mark.finding === 'worse' && s.answerWorse)}>
                      Worse
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        {draft && (
          <div {...stylex.props(s.draft)}>
            <div role="group" aria-label="What is it?" {...stylex.props(s.kinds)}>
              {KINDS.map(kind => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={draft.kind === kind}
                  onClick={() => onDraft({...draft, kind})}
                  {...stylex.props(s.answer, draft.kind === kind && s.kindOn)}>
                  {kind}
                </button>
              ))}
            </div>
            <TextArea
              label="Note"
              isLabelHidden
              rows={2}
              width="100%"
              placeholder="Size, where it is, what it looks like"
              value={draft.note}
              onChange={note => onDraft({...draft, note})}
            />
            <div {...stylex.props(s.buttons)}>
              <Button label="Cancel" variant="ghost" onClick={() => onDraft(null)} />
              <Button label="Save mark" variant="primary" isDisabled={draft.note.trim() === ''} onClick={onSaveDraft} />
            </div>
          </div>
        )}
      </section>

      <section aria-label="Grade">
        <h3 {...stylex.props(s.sectionTitle)}>Grade</h3>
        <div role="radiogroup" aria-label="Grade" {...stylex.props(s.grades)}>
          {GRADES.map(item => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={grade === item.id}
              aria-label={\`\${item.id}. \${item.meaning}\`}
              onClick={() => onGrade(item.id)}
              {...stylex.props(s.gradeButton, grade === item.id && s.gradeOn)}>
              {item.id}
            </button>
          ))}
        </div>
        <p {...stylex.props(s.note)}>
          {grade ? GRADES.find(item => item.id === grade)?.meaning : \`Last time it was \${piece.checks[0].grade}.\`}
        </p>
      </section>

      <div {...stylex.props(s.sign)}>
        <Button
          label={isSigned ? 'Signed today' : blocker || 'Sign this check'}
          variant="primary"
          size="lg"
          width="100%"
          isDisabled={isSigned || blocker !== ''}
          icon={isSigned ? <Icon icon={CheckIcon} size="sm" color="inherit" /> : undefined}
          onClick={onSign}
        />
      </div>

      <section aria-label="Past checks">
        <h3 {...stylex.props(s.sectionTitle)} style={{marginBlockEnd: 8}}>
          Past checks
        </h3>
        <ul {...stylex.props(s.history)}>
          {piece.checks.map(check => (
            <li key={check.date} {...stylex.props(s.past)}>
              <span {...stylex.props(s.grade)}>{check.grade}</span>
              <span>{check.by}</span>
              <span {...stylex.props(s.note)}>{check.date}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ============= PAGE =============

const POLICY_DAYS = 30;
/** Changing a signed check makes it due again. */
function reopened(piece: Piece): number {
  return piece.daysSince === 0 ? POLICY_DAYS + 1 : piece.daysSince;
}

export default function MuseumExhibitConditionLog() {
  const isNarrow = useMediaQuery('(max-width: 1199px)');
  const [pieces, setPieces] = useState(PIECES);
  const [pieceId, setPieceId] = useState('goblet');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [grades, setGrades] = useState<Record<string, Grade>>({});
  const [causes, setCauses] = useState<Partial<Record<CaseId, string>>>({});
  const [light, setLight] = useState('day');
  const canvas = useRef<HTMLDivElement>(null);

  const piece = pieces.find(item => item.id === pieceId) ?? pieces[0];
  const current = pieces.filter(item => item.daysSince <= POLICY_DAYS).length;
  const isUv = light === 'uv';

  const change = (patch: (piece: Piece) => Piece) =>
    setPieces(list => list.map(item => (item.id === piece.id ? patch(item) : item)));
  const pick = (id: string) => {
    setPieceId(id);
    setSelected(null);
    setDraft(null);
  };
  const startDraft = (x: number, y: number) => {
    setSelected(null);
    setDraft(old => ({x, y, kind: old?.kind ?? 'Chip', note: old?.note ?? ''}));
  };
  const dropMark = (event: MouseEvent<HTMLDivElement>) => {
    const box = canvas.current?.getBoundingClientRect();
    if (!box) return;
    startDraft(
      Math.round(((event.clientX - box.left) / box.width) * 400),
      Math.round(((event.clientY - box.top) / box.height) * 480),
    );
  };
  const nudge = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = {ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6]}[event.key];
    if (!step || !draft) return;
    event.preventDefault();
    setDraft({
      ...draft,
      x: Math.min(390, Math.max(10, draft.x + step[0])),
      y: Math.min(470, Math.max(10, draft.y + step[1])),
    });
  };
  const saveDraft = () => {
    if (!draft) return;
    const id = \`\${piece.id}-\${piece.marks.length + 1}\`;
    change(item => ({
      ...item,
      daysSince: reopened(item),
      marks: [...item.marks, {id, x: draft.x, y: draft.y, kind: draft.kind, note: draft.note.trim(), finding: 'new'}],
    }));
    setDraft(null);
    setSelected(id);
  };
  const sign = () => {
    const grade = grades[piece.id];
    if (!grade) return;
    change(item => ({...item, daysSince: 0, checks: [{date: 'Today', by: 'R. Tan', grade}, ...item.checks.filter(check => check.date !== 'Today')]}));
  };

  const list = (
    <ul aria-label="Objects" {...stylex.props(s.pieces, isNarrow && s.strip)}>
      {pieces.map(item => {
        const isDue = item.daysSince > POLICY_DAYS;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={item.id === piece.id}
              onClick={() => pick(item.id)}
              {...stylex.props(s.piece, isNarrow && s.pieceStrip, item.id === piece.id && s.pieceOn)}>
              <span {...stylex.props(s.thumb)}>
                <Glass piece={item} />
              </span>
              <span style={{minWidth: 0}}>
                <span {...stylex.props(s.pieceName)}>{item.name}</span>
                <span {...stylex.props(s.pieceNote, isDue && s.due, item.daysSince === 0 && s.done)}>
                  {item.daysSince === 0 ? 'Checked today' : isDue ? 'Check due' : \`\${item.daysSince} days ago\`}
                </span>
              </span>
              <span aria-label={\`Grade \${item.checks[0].grade}\`} {...stylex.props(s.grade)}>
                {item.checks[0].grade}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  const log = (
    <Log
      piece={piece}
      selected={selected}
      draft={draft}
      grade={grades[piece.id] ?? null}
      onSelect={setSelected}
      onFinding={(id, finding) => {
        change(item => ({...item, daysSince: reopened(item), marks: item.marks.map(mark => (mark.id === id ? {...mark, finding} : mark))}));
        setSelected(id);
      }}
      onAdd={() => startDraft(200, 240)}
      onDraft={setDraft}
      onSaveDraft={saveDraft}
      onGrade={grade => {
        setGrades(old => ({...old, [piece.id]: grade}));
        change(item => ({...item, daysSince: reopened(item)}));
      }}
      onSign={sign}
    />
  );

  return (
    <div {...stylex.props(s.page)} style={brandVars}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <svg viewBox="0 0 28 28" aria-hidden="true" {...stylex.props(s.mark)}>
                <rect width="28" height="28" rx="8" fill="var(--mu-brand)" />
                <path d="M9 7h10c0 5-2 8-5 8s-5-3-5-8zM14 15v5.5M10 21h8" fill="none" stroke="var(--mu-on-brand)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div {...stylex.props(s.title)}>
                <Heading level={4} accessibilityLevel={1} maxLines={1}>
                  Venetian Glass
                </Heading>
              </div>
              <span role="status" {...stylex.props(s.headerNote)}>
                {current === pieces.length ? 'All checks current' : \`\${current} of \${pieces.length} checks current\`}
              </span>
            </div>
          </LayoutHeader>
        }
        start={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={272} padding={0} role="navigation" label="Objects">
              {list}
            </LayoutPanel>
          )
        }
        content={
          <LayoutContent padding={0} role="main" label={piece.name}>
            <div {...stylex.props(s.center)}>
              {isNarrow && list}
              <div {...stylex.props(s.stage, isUv && s.stageUv)}>
                <div {...stylex.props(s.stageTop)}>
                  <SegmentedControl value={light} onChange={setLight} label="Light" size="sm">
                    <SegmentedControlItem value="day" label="Daylight" />
                    <SegmentedControlItem value="uv" label="Ultraviolet" />
                  </SegmentedControl>
                </div>
                <div ref={canvas} onClick={dropMark} {...stylex.props(s.canvas)}>
                  <div {...stylex.props(isUv && s.artUv)} style={{height: '100%'}}>
                    <Glass piece={piece} />
                  </div>
                  {isUv && piece.repair && (
                    <svg viewBox="0 0 400 480" aria-hidden="true" {...stylex.props(s.glow)}>
                      <defs>
                        <radialGradient id="mu-glow">
                          <stop offset="0" stopColor="#E9FFB0" />
                          <stop offset="0.45" stopColor="#9BF26B" stopOpacity="0.75" />
                          <stop offset="1" stopColor="#5BE06A" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <ellipse cx={piece.repair[0]} cy={piece.repair[1]} rx={piece.repair[2] * 1.8} ry={piece.repair[3] * 1.8} fill="url(#mu-glow)" />
                    </svg>
                  )}
                  {piece.marks.map((mark, index) => (
                    <button
                      key={mark.id}
                      type="button"
                      aria-label={\`Mark \${index + 1}, \${mark.kind}\`}
                      aria-pressed={selected === mark.id}
                      onClick={event => {
                        event.stopPropagation();
                        setDraft(null);
                        setSelected(mark.id);
                      }}
                      style={{left: \`\${mark.x / 4}%\`, top: \`\${mark.y / 4.8}%\`}}
                      {...stylex.props(
                        s.pin,
                        mark.finding === 'same' && s.pinSeen,
                        (mark.finding === 'worse' || mark.finding === 'new') && s.pinWorse,
                        selected === mark.id && s.pinOn,
                      )}>
                      {index + 1}
                    </button>
                  ))}
                  {draft && (
                    <button
                      type="button"
                      aria-label="New mark. Use the arrow keys to move it."
                      onClick={event => event.stopPropagation()}
                      onKeyDown={nudge}
                      style={{left: \`\${draft.x / 4}%\`, top: \`\${draft.y / 4.8}%\`}}
                      {...stylex.props(s.pin, s.pinDraft, s.pinOn)}>
                      {piece.marks.length + 1}
                    </button>
                  )}
                </div>
              </div>
              {isNarrow && log}
              <Climate
                caseId={piece.caseId}
                cause={causes[piece.caseId]}
                onCause={cause => setCauses(old => ({...old, [piece.caseId]: cause}))}
              />
            </div>
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={384} padding={0} role="complementary" label="Condition check">
              {log}
            </LayoutPanel>
          )
        }
      />
    </div>
  );
}
`;export{e as default};