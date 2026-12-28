var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Tourmark, Apartment Tour Scorecard: rate a home while you are standing in it,
 * then find out which one fits you best.
 *
 * Frame: header | view (Tour: homes in order, the floor plan, what you noticed.
 * Compare: ranked homes, then a slider for how much each thing matters) | tabs.
 *
 * The floor plan is the form. Each room is a button on the plan and fills in as
 * it is rated. A score is the weighted average of six ratings, so moving a
 * weight or a rating moves every score and the order. A dealbreaker takes a home
 * out of the ranking and keeps its notes.
 *
 * Responsive contract: one 430px column at every width, full height. On a phone
 * it is the screen; on a desktop it is centered on the page background.
 *
 * Color policy: tokens plus one blueprint blue in five steps. Darker is better,
 * and the number is always written in the room.
 *
 * Fixture policy: four homes with fixed plans and ratings. No network images.
 */

import {useState, type CSSProperties, type ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {
  ChevronRightIcon,
  ListOrderedIcon,
  RulerIcon,
  SunIcon,
  Volume1Icon,
  type LucideIcon,
} from 'lucide-react';

// ============= DATA =============

type Thing = 'living' | 'kitchen' | 'bedroom' | 'bath' | 'light' | 'quiet';
type Room = Exclude<Thing, 'light' | 'quiet'>;

const THINGS: {id: Thing; name: string; notes: string[]}[] = [
  {id: 'living', name: 'Living room', notes: ['Fits our sofa', 'Awkward shape', 'Nice floor']},
  {id: 'kitchen', name: 'Kitchen', notes: ['Gas stove', 'No dishwasher', 'Little counter']},
  {id: 'bedroom', name: 'Bedroom', notes: ['Fits a king', 'Big closet', 'Street side']},
  {id: 'bath', name: 'Bathroom', notes: ['Good pressure', 'No window', 'Old tiles']},
  {id: 'light', name: 'Daylight', notes: ['Morning sun', 'Faces a wall', 'Tall windows']},
  {id: 'quiet', name: 'Quiet', notes: ['Heard upstairs', 'Busy road', 'Thick walls']},
];
const WORDS = ['', 'Bad', 'Poor', 'Okay', 'Good', 'Great'];
const WEIGHTS = ['Not at all', 'A little', 'Quite a lot', 'A great deal'];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Moves the label off the furniture. */
  dx?: number;
  dy?: number;
}

interface Plan {
  rooms: Record<Room, Box>;
  /** Openings between rooms, as M x y then a horizontal or vertical run. */
  doors: string[];
  windows: string[];
  furniture: Record<Room, ReactNode>;
}

const Bed = ({x, y}: {x: number; y: number}) => (
  <g transform={\`translate(\${x} \${y})\`}>
    <rect width="44" height="48" rx="4" />
    <path d="M0 17H44" />
    <rect x="5" y="4" width="15" height="9" rx="3" />
    <rect x="24" y="4" width="15" height="9" rx="3" />
  </g>
);
const Sofa = ({x, y}: {x: number; y: number}) => (
  <g transform={\`translate(\${x} \${y})\`}>
    <rect width="58" height="22" rx="6" />
    <path d="M8 22V9H50V22M29 9V22" />
  </g>
);
const Stove = ({x, y}: {x: number; y: number}) => (
  <g transform={\`translate(\${x} \${y})\`}>
    <rect width="68" height="20" rx="2" />
    <path d="M24 0V20M46 0V20" />
    <circle cx="8" cy="6" r="2.6" />
    <circle cx="16" cy="6" r="2.6" />
    <circle cx="8" cy="14" r="2.6" />
    <circle cx="16" cy="14" r="2.6" />
    <rect x="50" y="4" width="14" height="12" rx="3" />
  </g>
);
const Tub = ({x, y}: {x: number; y: number}) => (
  <g transform={\`translate(\${x} \${y})\`}>
    <rect width="46" height="21" rx="4" />
    <rect x="4" y="4" width="38" height="13" rx="6.5" />
  </g>
);

const PLANS: Record<string, Plan> = {
  a: {
    rooms: {
      living: {x: 6, y: 6, w: 194, h: 128, dx: 14},
      kitchen: {x: 6, y: 134, w: 112, h: 90, dy: -13},
      bath: {x: 118, y: 134, w: 82, h: 90, dy: -13},
      bedroom: {x: 200, y: 6, w: 134, h: 218},
    },
    doors: ['M40 134h30', 'M200 92v26', 'M158 134h26', 'M200 184v26'],
    windows: ['M40 6h46', 'M112 6h46', 'M334 52v60', 'M6 160v34'],
    furniture: {
      living: <Sofa x={14} y={36} />,
      kitchen: <Stove x={16} y={198} />,
      bath: <Tub x={146} y={197} />,
      bedroom: <Bed x={246} y={14} />,
    },
  },
  b: {
    rooms: {
      bedroom: {x: 6, y: 6, w: 122, h: 132, dy: 25},
      bath: {x: 6, y: 138, w: 122, h: 86, dy: -12},
      living: {x: 128, y: 6, w: 206, h: 138, dy: -8},
      kitchen: {x: 128, y: 144, w: 206, h: 80, dx: 30},
    },
    doors: ['M128 96v28', 'M78 138h28', 'M210 144h56'],
    windows: ['M34 6h58', 'M170 6h50', 'M246 6h50', 'M334 40v60'],
    furniture: {
      bedroom: <Bed x={14} y={14} />,
      bath: <Tub x={14} y={196} />,
      living: <Sofa x={264} y={112} />,
      kitchen: <Stove x={140} y={196} />,
    },
  },
  c: {
    rooms: {
      living: {x: 6, y: 6, w: 152, h: 218},
      kitchen: {x: 158, y: 6, w: 176, h: 84, dx: -46},
      bath: {x: 158, y: 90, w: 76, h: 134},
      bedroom: {x: 234, y: 90, w: 100, h: 134, dy: -34},
    },
    doors: ['M158 36v34', 'M158 150v26', 'M234 120v26'],
    windows: ['M6 40v56', 'M6 134v56', 'M334 130v56'],
    furniture: {
      living: <Sofa x={52} y={194} />,
      kitchen: <Stove x={256} y={14} />,
      bath: <Tub x={173} y={196} />,
      bedroom: <Bed x={278} y={168} />,
    },
  },
  d: {
    rooms: {
      kitchen: {x: 6, y: 6, w: 104, h: 112, dy: 10},
      living: {x: 110, y: 6, w: 224, h: 112},
      bath: {x: 6, y: 118, w: 92, h: 106, dy: -14},
      bedroom: {x: 98, y: 118, w: 236, h: 106, dx: -16},
    },
    doors: ['M110 56v36', 'M190 118h30', 'M98 176v26'],
    windows: ['M140 6h54', 'M216 6h54', 'M334 30v56', 'M170 224h70', 'M334 142v50'],
    furniture: {
      kitchen: <Stove x={14} y={14} />,
      living: <Sofa x={268} y={88} />,
      bath: <Tub x={14} y={196} />,
      bedroom: <Bed x={282} y={168} />,
    },
  },
};

interface Note {
  score: number;
  ticks: string[];
  text: string;
}

interface Home {
  id: string;
  name: string;
  building: string;
  rent: string;
  size: string;
  ruledOut: boolean;
  notes: Record<Thing, Note>;
}

function notes(scores: number[], ticks: Partial<Record<Thing, string[]>>): Record<Thing, Note> {
  return Object.fromEntries(
    THINGS.map((thing, i) => [
      thing.id,
      {score: scores[i], ticks: ticks[thing.id] ?? [], text: ''},
    ]),
  ) as Record<Thing, Note>;
}

const START: Home[] = [
  {
    id: 'a',
    name: '4B',
    building: 'Alder House',
    rent: '$2,450',
    size: '640 sq ft',
    ruledOut: false,
    notes: notes([4, 3, 5, 3, 5, 3], {
      living: ['Fits our sofa'],
      kitchen: ['Gas stove', 'Little counter'],
      bedroom: ['Fits a king', 'Big closet'],
      light: ['Morning sun'],
    }),
  },
  {
    id: 'b',
    name: '12',
    building: 'Corwin Street',
    rent: '$2,380',
    size: '610 sq ft',
    ruledOut: false,
    notes: notes([4, 4, 3, 4, 3, 5], {quiet: ['Thick walls'], bath: ['Good pressure']}),
  },
  {
    id: 'c',
    name: '7A',
    building: 'The Mill',
    rent: '$2,190',
    size: '590 sq ft',
    ruledOut: false,
    notes: notes([5, 4, 2, 2, 4, 2], {quiet: ['Busy road'], bath: ['Old tiles', 'No window']}),
  },
  {
    id: 'd',
    name: 'PH2',
    building: 'Barrow Crossing',
    rent: '$2,900',
    size: '760 sq ft',
    ruledOut: false,
    notes: notes([4, 2, 4, 3, 5, 1], {quiet: ['Heard upstairs'], kitchen: ['No dishwasher']}),
  },
];

function scoreOf(home: Home, weights: Record<Thing, number>): number {
  const total = THINGS.reduce((sum, thing) => sum + weights[thing.id], 0);
  if (total === 0) return 0;
  const got = THINGS.reduce(
    (sum, thing) => sum + weights[thing.id] * home.notes[thing.id].score,
    0,
  );
  return Math.round((got / total) * 20);
}

// ============= FLOOR PLAN =============

function FloorPlan({home, onPick}: {home: Home; onPick: (thing: Thing) => void}) {
  const plan = PLANS[home.id];
  const boxes = Object.entries(plan.rooms) as [Room, Box][];
  return (
    <div {...stylex.props(s.plan)}>
      <svg viewBox="0 0 340 230" aria-hidden="true" {...stylex.props(s.planArt)}>
        {boxes.map(([id, box]) => (
          <rect
            key={id}
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            fill={\`var(--rate-\${home.notes[id].score})\`}
            style={{transition: 'fill 220ms'}}
          />
        ))}
        {boxes.map(([id]) => (
          <g
            key={id}
            fill="none"
            stroke={home.notes[id].score >= 4 ? 'var(--on-rate)' : 'var(--wall)'}
            strokeOpacity="0.42"
            strokeWidth="1.4"
            strokeLinejoin="round">
            {plan.furniture[id]}
          </g>
        ))}
        <g fill="none" stroke="var(--wall)" strokeWidth="4.5" strokeLinejoin="round">
          {boxes.map(([id, box]) => (
            <rect key={id} x={box.x} y={box.y} width={box.w} height={box.h} />
          ))}
        </g>
        {plan.doors.map(d => (
          <path key={d} d={d} fill="none" stroke="var(--canvas)" strokeWidth="6" />
        ))}
        {plan.windows.map(d => (
          <g key={d} fill="none">
            <path d={d} stroke="var(--canvas)" strokeWidth="6" />
            <path d={d} stroke="var(--wall)" strokeWidth="4.5" />
            <path d={d} stroke="var(--canvas)" strokeWidth="2" />
          </g>
        ))}
      </svg>
      {boxes.map(([id, box]) => {
        const {score} = home.notes[id];
        const name = THINGS.find(thing => thing.id === id)!.name;
        return (
          <button
            key={id}
            type="button"
            aria-label={\`\${name}, \${WORDS[score]}, \${score} of 5\`}
            onClick={() => onPick(id)}
            {...stylex.props(shell.tap, s.room, score >= 4 && s.roomDark)}
            style={{
              left: \`\${(box.x / 340) * 100}%\`,
              top: \`\${(box.y / 230) * 100}%\`,
              width: \`\${(box.w / 340) * 100}%\`,
              height: \`\${(box.h / 230) * 100}%\`,
            }}>
            <span
              {...stylex.props(s.roomLabel)}
              style={{
                translate: \`\${((box.dx ?? 0) / box.w) * 100}cqw \${((box.dy ?? 0) / box.h) * 100}cqh\`,
              }}>
              <span {...stylex.props(s.roomScore)}>{score}</span>
              <span {...stylex.props(s.roomName)}>{name.replace(' room', '')}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #0E1220)',
  '--color-background-body': 'light-dark(#EDF0F7, #080A12)',
  '--color-background-surface': 'light-dark(#FFFFFF, #171C2C)',
  '--color-accent': 'light-dark(#24479E, #A5BBFF)',
  '--color-text-accent': 'light-dark(#24479E, #A5BBFF)',
  '--color-on-accent': 'light-dark(#FFFFFF, #0E1A3D)',
  '--color-accent-muted': 'light-dark(#E3E9F8, #223056)',
  '--wall': 'light-dark(#14224A, #C9D5F7)',
  '--rate-1': 'light-dark(#F4F6FB, #161C2E)',
  '--rate-2': 'light-dark(#DDE5F6, #1F2946)',
  '--rate-3': 'light-dark(#B9C9EE, #28365F)',
  '--rate-4': 'light-dark(#4E70BE, #3B538F)',
  '--rate-5': 'light-dark(#24479E, #4E72CC)',
  '--on-rate': '#FFFFFF',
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
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  num: {fontVariantNumeric: 'tabular-nums'},
  clip: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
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
  cta: {flexShrink: 0, height: '50px', fontSize: '16px', fontWeight: 600},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  homes: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '6px',
    marginBlockEnd: '18px',
  },
  home: {
    minHeight: '58px',
    paddingInline: '10px',
    paddingBlock: '7px',
    borderRadius: '14px',
    backgroundColor: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
  },
  homeOn: {backgroundColor: 'var(--color-accent-muted)'},
  homeScore: {
    display: 'block',
    fontSize: '20px',
    lineHeight: '24px',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  },
  out: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)', fontWeight: 500},
  top: {display: 'flex', alignItems: 'flex-end', gap: '12px', marginBlockEnd: '14px'},
  big: {
    fontSize: '44px',
    lineHeight: '46px',
    fontWeight: 700,
    letterSpacing: '-0.03em',
    fontVariantNumeric: 'tabular-nums',
  },
  plan: {position: 'relative', marginInline: '-6px'},
  planArt: {display: 'block', width: '100%'},
  room: {
    position: 'absolute',
    display: 'flex',
    containerType: 'size',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-text-primary)',
    boxShadow: {default: 'none', ':hover': 'inset 0 0 0 4px var(--color-overlay-pressed)'},
    outlineOffset: '-6px',
    textAlign: 'center',
  },
  roomLabel: {display: 'flex', flexDirection: 'column', alignItems: 'center'},
  roomDark: {color: 'var(--on-rate)'},
  roomScore: {fontSize: '26px', lineHeight: '30px', fontWeight: 700},
  roomName: {fontSize: '13px', lineHeight: '17px', fontWeight: 600},
  pair: {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBlockStart: '12px'},
  half: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '56px',
    paddingInline: '14px',
    borderRadius: '14px',
    fontWeight: 600,
    fontSize: '15px',
  },
  section: {marginBlockStart: '26px'},
  noteRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    minHeight: '60px',
    paddingBlock: '8px',
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: 'var(--color-border)',
  },
  ranked: {position: 'relative', marginBlockStart: '16px'},
  rank: {
    position: 'absolute',
    insetInline: 0,
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignContent: 'center',
    rowGap: '7px',
    height: '70px',
    transitionProperty: 'transform',
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
    transitionDuration: {default: '420ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  track: {
    gridColumn: '1 / -1',
    height: '8px',
    borderRadius: '4px',
    overflow: 'hidden',
    backgroundColor: 'var(--rate-2)',
  },
  fill: {
    display: 'block',
    height: '100%',
    borderRadius: '4px',
    backgroundColor: 'var(--rate-4)',
    transition: 'width 300ms',
  },
  fillBest: {backgroundColor: 'var(--color-accent)'},
  fillOut: {backgroundColor: 'var(--rate-3)'},
  weight: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'center',
    paddingBlock: '10px 2px',
    minHeight: '62px',
  },
  wide: {gridColumn: '1 / -1', paddingBlock: '6px'},
  tabs: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(10px, env(safe-area-inset-bottom))',
  },
  tab: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    height: '52px',
    borderRadius: '14px',
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 600,
    color: 'var(--color-text-secondary)',
  },
  tabOn: {color: 'var(--color-text-accent)'},
  rates: {display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px'},
  rate: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '64px',
    borderRadius: '14px',
    fontSize: '22px',
    lineHeight: '26px',
    fontWeight: 700,
    backgroundColor: 'var(--rate-1)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
  },
  rateWord: {fontSize: '12px', lineHeight: '15px', fontWeight: 600},
  chips: {display: 'flex', flexWrap: 'wrap', gap: '8px'},
  chip: {
    height: '44px',
    paddingInline: '15px',
    borderRadius: '22px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    fontSize: '15px',
  },
});

const EXTRA: {id: Thing; icon: LucideIcon}[] = [
  {id: 'light', icon: SunIcon},
  {id: 'quiet', icon: Volume1Icon},
];

// ============= PAGE =============

export default function MobileApartmentTourScorecard() {
  const [homes, setHomes] = useState(START);
  const [openId, setOpenId] = useState('a');
  const [view, setView] = useState<'tour' | 'compare'>('tour');
  const [thing, setThing] = useState<Thing>('kitchen');
  const [isRating, setIsRating] = useState(false);
  const [weights, setWeights] = useState<Record<Thing, number>>({
    living: 1,
    kitchen: 1,
    bedroom: 2,
    bath: 1,
    light: 2,
    quiet: 1,
  });

  const ranked = [...homes].sort(
    (a, b) => Number(a.ruledOut) - Number(b.ruledOut) || scoreOf(b, weights) - scoreOf(a, weights),
  );
  const home = homes.find(each => each.id === openId)!;
  const best = ranked[0];
  const inPlay = ranked.filter(each => !each.ruledOut);
  const lead = inPlay.length > 1 ? scoreOf(inPlay[0], weights) - scoreOf(inPlay[1], weights) : 0;
  const active = THINGS.find(each => each.id === thing)!;
  const note = home.notes[thing];

  const patch = (change: Partial<Home>) =>
    setHomes(all => all.map(each => (each.id === openId ? {...each, ...change} : each)));
  const patchNote = (change: Partial<Note>) =>
    patch({notes: {...home.notes, [thing]: {...note, ...change}}});
  const pick = (next: Thing) => {
    setThing(next);
    setIsRating(true);
  };

  const tour = (
    <>
      <div role="group" aria-label="Homes, best first" {...stylex.props(s.homes)}>
        {ranked.map(each => (
          <button
            key={each.id}
            type="button"
            aria-pressed={each.id === openId}
            onClick={() => setOpenId(each.id)}
            {...stylex.props(shell.tap, s.home, each.id === openId && s.homeOn)}>
            <span {...stylex.props(shell.note)}>{each.name}</span>
            <span {...stylex.props(s.homeScore, each.ruledOut && s.out)}>
              {scoreOf(each, weights)}
            </span>
          </button>
        ))}
      </div>
      <div {...stylex.props(s.top)}>
        <div {...stylex.props(shell.grow)}>
          <Heading level={1} xstyle={shell.title}>
            Unit {home.name}
          </Heading>
          <p {...stylex.props(shell.note)}>
            {home.building}, {home.rent}, {home.size}
          </p>
        </div>
        <span
          aria-label={\`Score \${scoreOf(home, weights)} of 100\`}
          {...stylex.props(s.big, home.ruledOut && s.out)}>
          {scoreOf(home, weights)}
        </span>
      </div>

      <FloorPlan home={home} onPick={pick} />

      <div {...stylex.props(s.pair)}>
        {EXTRA.map(({id, icon}) => {
          const {score} = home.notes[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => pick(id)}
              {...stylex.props(shell.tap, s.half)}
              style={{
                backgroundColor: \`var(--rate-\${score})\`,
                color: score >= 4 ? 'var(--on-rate)' : 'inherit',
              }}>
              <Icon icon={icon} size="md" />
              <span {...stylex.props(shell.grow)}>{id === 'light' ? 'Daylight' : 'Quiet'}</span>
              <span style={{fontSize: 20, fontWeight: 700}}>{score}</span>
            </button>
          );
        })}
      </div>

      <section {...stylex.props(s.section)}>
        <Heading level={2} xstyle={shell.h2}>
          What you noticed
        </Heading>
        {THINGS.filter(
          each => home.notes[each.id].ticks.length > 0 || home.notes[each.id].text !== '',
        ).map(each => {
          const {ticks, text} = home.notes[each.id];
          return (
            <button
              key={each.id}
              type="button"
              onClick={() => pick(each.id)}
              {...stylex.props(shell.tap, s.noteRow)}>
              <span {...stylex.props(shell.grow)}>
                <span {...stylex.props(shell.strong)}>{each.name}</span>
                <span {...stylex.props(shell.note)} style={{display: 'block'}}>
                  {[...ticks, text]
                    .filter(Boolean)
                    .map((word, i) => (i === 0 ? word : word[0].toLowerCase() + word.slice(1)))
                    .join(', ')}
                </span>
              </span>
              <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
            </button>
          );
        })}
        <div style={{paddingBlockStart: 18}}>
          <Switch
            label="Dealbreaker"
            description="Rules this home out. Your notes stay."
            labelPosition="start"
            labelSpacing="spread"
            width="100%"
            value={home.ruledOut}
            onChange={ruledOut => patch({ruledOut})}
          />
        </div>
      </section>
    </>
  );

  const compare = (
    <>
      <Heading level={1} xstyle={shell.title}>
        {inPlay.length === 0
          ? 'Every home is ruled out'
          : lead === 0 && inPlay.length > 1
            ? \`\${inPlay[0].name} and \${inPlay[1].name} are tied\`
            : \`Unit \${best.name} fits you best\`}
      </Heading>
      <p aria-live="polite" {...stylex.props(shell.note)}>
        {inPlay.length < 2
          ? 'Tour another home to compare.'
          : lead === 0
            ? 'Change what matters to break the tie.'
            : \`\${lead} \${lead === 1 ? 'point' : 'points'} ahead of \${inPlay[1].name}, for \${best.rent} a month.\`}
      </p>
      <div {...stylex.props(s.ranked)} style={{height: homes.length * 70}}>
        {homes.map(each => {
          const score = scoreOf(each, weights);
          const isBest = each.id === best.id && !each.ruledOut;
          return (
            <button
              key={each.id}
              type="button"
              onClick={() => {
                setOpenId(each.id);
                setView('tour');
              }}
              {...stylex.props(shell.tap, s.rank)}
              style={{transform: \`translateY(\${ranked.indexOf(each) * 70}px)\`}}>
              <span {...stylex.props(shell.clip)}>
                <span {...stylex.props(shell.strong)}>{each.name}</span>
                <span {...stylex.props(shell.note)} style={{marginInlineStart: 8}}>
                  {each.ruledOut ? 'Ruled out' : \`\${each.building}, \${each.rent}\`}
                </span>
              </span>
              <span {...stylex.props(shell.strong, shell.num, each.ruledOut && s.out)}>
                {score}
              </span>
              <span {...stylex.props(s.track)}>
                <span
                  {...stylex.props(s.fill, isBest && s.fillBest, each.ruledOut && s.fillOut)}
                  style={{width: \`\${score}%\`}}
                />
              </span>
            </button>
          );
        })}
      </div>
      <section {...stylex.props(s.section)}>
        <Heading level={2} xstyle={shell.h2}>
          How much it matters
        </Heading>
        {THINGS.map(each => (
          <div key={each.id} {...stylex.props(s.weight)}>
            <span {...stylex.props(shell.strong)}>{each.name}</span>
            <span {...stylex.props(shell.note)}>{WEIGHTS[weights[each.id]]}</span>
            <div {...stylex.props(s.wide)}>
              <Slider
                label={\`How much \${each.name.toLowerCase()} matters\`}
                isLabelHidden
                min={0}
                max={3}
                value={weights[each.id]}
                onChange={(value: number) => setWeights(all => ({...all, [each.id]: value}))}
                formatValue={(value: number) => WEIGHTS[value]}
                valueDisplay="none"
              />
            </div>
          </div>
        ))}
      </section>
    </>
  );

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div {...stylex.props(shell.phone)}>
        <main key={view} {...stylex.props(shell.scroll)} style={{paddingBlockStart: 16}}>
          {view === 'tour' ? tour : compare}
        </main>
        <nav aria-label="Views" {...stylex.props(shell.dock, s.tabs)}>
          {(
            [
              ['tour', 'Tour', RulerIcon],
              ['compare', 'Compare', ListOrderedIcon],
            ] as const
          ).map(([id, name, icon]) => (
            <button
              key={id}
              type="button"
              aria-current={view === id ? 'page' : undefined}
              onClick={() => setView(id)}
              {...stylex.props(shell.tap, s.tab, view === id && s.tabOn)}>
              <Icon icon={icon} size="lg" />
              {name}
            </button>
          ))}
        </nav>
      </div>

      <BottomSheet
        isOpen={isRating}
        onOpenChange={setIsRating}
        label={\`Rate \${active.name.toLowerCase()}\`}
        height="hug"
        padding={5}
        style={SHEET}>
        <div {...stylex.props(shell.sheetBody)}>
          <div>
            <Heading level={2} xstyle={shell.h2}>
              {active.name}
            </Heading>
            <p {...stylex.props(shell.note)}>
              Unit {home.name}, {home.building}
            </p>
          </div>
          <div role="group" aria-label="Rating" {...stylex.props(s.rates)}>
            {[1, 2, 3, 4, 5].map(score => (
              <button
                key={score}
                type="button"
                aria-pressed={note.score === score}
                onClick={() => patchNote({score})}
                {...stylex.props(shell.tap, s.rate)}
                style={
                  note.score === score
                    ? {
                        backgroundColor: 'var(--color-accent)',
                        borderColor: 'var(--color-accent)',
                        color: 'var(--color-on-accent)',
                      }
                    : undefined
                }>
                {score}
                <span {...stylex.props(s.rateWord)}>{WORDS[score]}</span>
              </button>
            ))}
          </div>
          <div {...stylex.props(s.chips)}>
            {active.notes.map(name => (
              <ToggleButton
                key={name}
                label={name}
                isPressed={note.ticks.includes(name)}
                onPressedChange={isOn =>
                  patchNote({
                    ticks: isOn ? [...note.ticks, name] : note.ticks.filter(tick => tick !== name),
                  })
                }
                xstyle={s.chip}
              />
            ))}
          </div>
          <TextInput
            label="Anything else"
            size="lg"
            placeholder="Outlets, smells, noises"
            value={note.text}
            onChange={text => patchNote({text})}
          />
          <Button
            label="Done"
            variant="primary"
            width="100%"
            xstyle={shell.cta}
            onClick={() => setIsRating(false)}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};