var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Building Access Review: once a quarter, who should still be able to open
 * which door.
 *
 * Frame: LayoutHeader (mark, progress, finish) | LayoutContent: four floors as
 * small slabs above the plan of the chosen floor | LayoutPanel end 620: the
 * badges that open the chosen room, each kept or removed.
 *
 * The plan is the navigation. Every room carries the number of badges still to
 * decide, and turns to a check when that reaches zero. "Unused" gathers every
 * badge that hasn't opened its door in 90 days, across all floors, so they can
 * be selected and removed together. Finishing lists what will be switched off.
 *
 * Responsive contract:
 * - >=1180px: plan and badges side by side, each scrolling by itself.
 * - <1180px: one column, plan first, badges below.
 * - <=640px: floors two by two; the use strip drops and rows stack.
 *
 * Container policy: hairline rows, no cards. The plan is drawn on the page.
 *
 * Color policy: tokens plus one brass accent. Red is only for removal.
 *
 * Fixture policy: fixed badges as of October 5, 2026. Counts are derived.
 */

import {useState, type CSSProperties} from 'react';

import * as stylex from '@stylexjs/stylex';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {Layout, LayoutContent, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextInput} from '@astryxdesign/core/TextInput';
import {CheckIcon, SearchIcon, XIcon} from 'lucide-react';

// ============= BUILDING =============

interface Zone {
  id: string;
  name: string;
  /** Outline on a 600 by 400 plan. */
  shape: string;
  label: [number, number];
  /** Furniture, drawn faintly so a room reads as a room. */
  inside: string;
  /** Where the door is: a gap in the wall. */
  door: [number, number, number, number];
}

interface Floor {
  id: string;
  short: string;
  name: string;
  zones: Zone[];
}

function boxes(
  x: number,
  y: number,
  columns: number,
  rows: number,
  width: number,
  height: number,
  gapX: number,
  gapY: number,
): string {
  let path = '';
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      path += \`M\${x + column * (width + gapX)} \${y + row * (height + gapY)}h\${width}v\${height}h\${-width}z\`;
    }
  }
  return path;
}

const FLOORS: Floor[] = [
  {
    id: 'f3',
    short: '3',
    name: 'Offices',
    zones: [
      {
        id: 'office',
        name: 'Open office',
        shape: 'M20 20H340V150H240V380H20Z',
        label: [120, 200],
        inside: boxes(44, 44, 5, 2, 40, 18, 14, 10) + boxes(44, 262, 3, 3, 40, 18, 14, 14),
        door: [240, 188, 240, 214],
      },
      {
        id: 'exec',
        name: 'Executive suite',
        shape: 'M340 20H580V150H340Z',
        label: [460, 78],
        inside: 'M364 112h46v18h-46zM510 112h46v18h-46z',
        door: [340, 100, 340, 126],
      },
      {
        id: 'server',
        name: 'Server room',
        shape: 'M340 150H580V250H340Z',
        label: [460, 188],
        inside: boxes(368, 218, 9, 1, 16, 20, 7, 0),
        door: [340, 188, 340, 214],
      },
      {
        id: 'finance',
        name: 'Finance',
        shape: 'M240 250H580V380H240Z',
        label: [410, 300],
        inside: boxes(268, 342, 6, 1, 38, 18, 12, 0),
        door: [276, 250, 302, 250],
      },
    ],
  },
  {
    id: 'f2',
    short: '2',
    name: 'Labs',
    zones: [
      {
        id: 'wetlab',
        name: 'Wet lab',
        shape: 'M20 20H240V250H20Z',
        label: [130, 130],
        inside:
          boxes(44, 44, 1, 1, 172, 16, 0, 0) +
          boxes(44, 74, 1, 1, 172, 16, 0, 0) +
          boxes(44, 210, 1, 1, 172, 16, 0, 0),
        door: [240, 188, 240, 214],
      },
      {
        id: 'chem',
        name: 'Chemical store',
        shape: 'M20 250H240V380H20Z',
        label: [130, 304],
        inside: boxes(40, 344, 8, 1, 16, 18, 7, 0),
        door: [96, 250, 122, 250],
      },
      {
        id: 'meeting',
        name: 'Meeting rooms',
        shape: 'M240 20H580V150H240Z',
        label: [410, 78],
        inside: 'M270 114h70v16h-70zM374 114h70v16h-70zM478 114h70v16h-70z',
        door: [276, 150, 302, 150],
      },
      {
        id: 'clean',
        name: 'Clean room',
        shape: 'M340 150H580V380H240V250H340Z',
        label: [450, 226],
        inside: boxes(268, 336, 7, 1, 32, 20, 10, 0) + boxes(268, 290, 7, 1, 32, 20, 10, 0),
        door: [340, 188, 340, 214],
      },
    ],
  },
  {
    id: 'f1',
    short: '1',
    name: 'Ground',
    zones: [
      {
        id: 'security',
        name: 'Security desk',
        shape: 'M20 20H240V150H20Z',
        label: [130, 76],
        inside: boxes(44, 114, 6, 1, 22, 16, 8, 0),
        door: [150, 150, 176, 150],
      },
      {
        id: 'mail',
        name: 'Mail room',
        shape: 'M240 20H400V150H240Z',
        label: [320, 76],
        inside: boxes(262, 114, 5, 1, 18, 16, 6, 0),
        door: [276, 150, 302, 150],
      },
      {
        id: 'lobby',
        name: 'Lobby',
        shape: 'M20 150H240V250H340V380H20Z',
        label: [130, 226],
        inside: 'M44 330h64v22h-64zM126 330h64v22h-64zM232 318h72v34h-72z',
        door: [20, 250, 20, 290],
      },
      {
        id: 'cafe',
        name: 'Café',
        shape: 'M400 20H580V380H340V150H400Z',
        label: [476, 180],
        inside: boxes(430, 48, 4, 2, 18, 18, 14, 14) + boxes(366, 280, 6, 2, 18, 18, 16, 16),
        door: [340, 188, 340, 214],
      },
    ],
  },
  {
    id: 'b1',
    short: 'B1',
    name: 'Basement',
    zones: [
      {
        id: 'parking',
        name: 'Parking',
        shape: 'M20 20H580V150H240V250H20Z',
        label: [130, 186],
        inside: boxes(40, 36, 12, 1, 34, 56, 10, 0),
        door: [580, 100, 580, 136],
      },
      {
        id: 'dock',
        name: 'Loading dock',
        shape: 'M20 250H340V380H20Z',
        label: [180, 300],
        inside: boxes(44, 344, 5, 1, 44, 36, 14, 0),
        door: [276, 250, 302, 250],
      },
      {
        id: 'power',
        name: 'Power room',
        shape: 'M340 150H580V380H340Z',
        label: [460, 226],
        inside: boxes(370, 292, 4, 1, 34, 60, 14, 0),
        door: [340, 188, 340, 214],
      },
    ],
  },
];

const ZONES = FLOORS.flatMap(floor => floor.zones.map(zone => ({...zone, floor})));

// ============= BADGES =============

interface Person {
  name: string;
  job: string;
  /** Something that changed since the badge was given. */
  change?: string;
}

const PEOPLE = {
  amara: {name: 'Amara Osei', job: 'Facilities lead'},
  ben: {name: 'Ben Castellano', job: 'Security, day shift'},
  chiara: {name: 'Chiara Ruiz', job: 'Lab technician'},
  dmitri: {name: 'Dmitri Volkov', job: 'Network engineer'},
  elena: {name: 'Elena Marsh', job: 'Finance manager'},
  farid: {name: 'Farid Nasser', job: 'Electrician, Voltline', change: 'Contract ended Aug 31'},
  grace: {name: 'Grace Lin', job: 'Chief of staff'},
  hugo: {name: 'Hugo Bergman', job: 'Chemist'},
  imani: {name: 'Imani Brooks', job: 'Mail room'},
  jonas: {
    name: 'Jonas Weber',
    job: 'Systems engineer',
    change: 'Moved to the Berlin office in July',
  },
  keiko: {name: 'Keiko Tanaka', job: 'Process engineer'},
  liam: {name: 'Liam Doyle', job: 'Accountant', change: 'Left the company Sep 18'},
  mina: {name: 'Mina Park', job: 'Product designer'},
  noor: {name: 'Noor Haddad', job: 'Security, night shift'},
  oscar: {name: 'Oscar Lindgren', job: 'Café manager, Greentable'},
  petra: {name: 'Petra Novak', job: 'Lab safety officer'},
  quinn: {name: 'Quinn Abara', job: 'Data center technician'},
  rosa: {name: 'Rosa Jimenez', job: 'Cleaning, BrightCo'},
  sam: {name: 'Sam Whitlock', job: 'Recruiter', change: 'Changed teams in June'},
  tomas: {name: 'Tomás Rey', job: 'Warehouse'},
} satisfies Record<string, Person>;

type PersonId = keyof typeof PEOPLE;

/** Days since each badge last opened the door. 999 means it never has. */
const GRANTS: Record<string, [PersonId, number][]> = {
  server: [
    ['dmitri', 0],
    ['quinn', 1],
    ['amara', 26],
    ['ben', 41],
    ['jonas', 97],
    ['farid', 121],
    ['mina', 999],
  ],
  office: [
    ['mina', 0],
    ['elena', 0],
    ['grace', 0],
    ['sam', 3],
    ['rosa', 1],
    ['liam', 19],
  ],
  exec: [
    ['grace', 0],
    ['elena', 6],
    ['rosa', 1],
    ['sam', 134],
    ['jonas', 999],
  ],
  finance: [
    ['elena', 0],
    ['rosa', 2],
    ['liam', 17],
    ['grace', 104],
  ],
  wetlab: [
    ['chiara', 0],
    ['hugo', 0],
    ['petra', 4],
    ['rosa', 1],
    ['keiko', 112],
  ],
  chem: [
    ['hugo', 1],
    ['petra', 4],
    ['chiara', 58],
    ['tomas', 118],
    ['keiko', 999],
  ],
  meeting: [
    ['mina', 0],
    ['sam', 2],
    ['grace', 1],
    ['rosa', 1],
  ],
  clean: [
    ['keiko', 0],
    ['petra', 11],
    ['amara', 47],
    ['farid', 126],
  ],
  security: [
    ['ben', 0],
    ['noor', 0],
    ['amara', 8],
    ['tomas', 142],
  ],
  mail: [
    ['imani', 0],
    ['tomas', 1],
    ['noor', 33],
    ['sam', 999],
  ],
  lobby: [
    ['ben', 0],
    ['noor', 0],
    ['imani', 0],
    ['oscar', 1],
  ],
  cafe: [
    ['oscar', 0],
    ['rosa', 1],
    ['imani', 2],
  ],
  parking: [
    ['ben', 0],
    ['elena', 0],
    ['tomas', 0],
    ['jonas', 95],
    ['liam', 18],
  ],
  dock: [
    ['tomas', 0],
    ['imani', 1],
    ['oscar', 2],
    ['farid', 119],
  ],
  power: [
    ['amara', 5],
    ['quinn', 14],
    ['farid', 38],
    ['dmitri', 109],
  ],
};

interface Grant {
  id: string;
  zone: (typeof ZONES)[number];
  person: Person;
  days: number;
}

const ALL: Grant[] = ZONES.flatMap(zone =>
  GRANTS[zone.id].map(([personId, days]) => ({
    id: \`\${zone.id}-\${personId}\`,
    zone,
    person: PEOPLE[personId],
    days,
  })),
);

const CHANGED = Object.values(PEOPLE as Record<string, Person>)
  .filter(person => person.change)
  .map(person => ({person, grants: ALL.filter(grant => grant.person === person)}));

type Decision = 'keep' | 'remove';
type Decisions = Record<string, Decision | undefined>;

/** The shared rooms were reviewed last week. */
const START: Decisions = Object.fromEntries(
  ALL.filter(
    grant => ['lobby', 'cafe', 'meeting', 'office'].includes(grant.zone.id) && !grant.person.change,
  ).map(grant => [grant.id, 'keep' as const]),
);

const isUnused = (grant: Grant) => grant.days > 90;

function lastUsed(days: number): string {
  if (days === 999) return 'Never used';
  if (days === 0) return 'Used today';
  if (days === 1) return 'Used yesterday';
  if (days < 28) return \`Used \${days} days ago\`;
  const date = new Date(Date.UTC(2026, 9, 5) - days * 86400000);
  return \`Last used \${date.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'})}\`;
}

/** How many days a week the door was opened, for the last 13 weeks. */
function weeksOf(grant: Grant): number[] {
  const seed =
    grant.id.length * 7 + grant.id.charCodeAt(grant.id.length - 1) + grant.id.charCodeAt(0);
  const usual = grant.days <= 1 ? 4.4 : grant.days < 10 ? 2.4 : 1;
  return Array.from({length: 13}, (_, week) => {
    const age = (12 - week) * 7;
    if (grant.days > age + 6) return 0;
    const wave = Math.abs(Math.sin(seed * 3.7 + week * 2.3));
    const isLast = grant.days > age - 1 && grant.days <= age + 6;
    if (usual === 1 && !isLast && wave < 0.55) return 0;
    return Math.max(1, Math.min(5, Math.round(usual * (0.7 + wave * 0.5))));
  });
}

function plural(count: number, one: string, many = \`\${one}s\`): string {
  return \`\${count} \${count === 1 ? one : many}\`;
}

// ============= STYLES =============

const PALETTE = {
  '--color-accent': 'light-dark(#7F560C, #E5B558)',
  '--color-text-accent': 'light-dark(#7F560C, #E5B558)',
  '--color-on-accent': 'light-dark(#FFFFFF, #2B1D02)',
  '--color-accent-muted': 'light-dark(#F8EFDC, #352A14)',
  '--color-background-body': 'light-dark(#FFFFFF, #141310)',
  '--color-background-surface': 'light-dark(#FFFFFF, #141310)',
  '--color-text-secondary': 'light-dark(#625D54, #AEA89C)',
  '--ba-wall': 'light-dark(#3C382F, #A39C8B)',
  '--ba-room': 'light-dark(#FAF8F4, #1D1B17)',
  '--ba-room-hover': 'light-dark(#F4EFE5, #27241E)',
  '--ba-room-on': 'light-dark(#F6E6C3, #4A3914)',
  '--ba-inside': 'light-dark(#DDD7CA, #36322A)',
  '--ba-core': 'light-dark(#E6E1D6, #2C2923)',
  '--ba-remove': 'light-dark(#B8232C, #FF908C)',
  '--ba-on-remove': 'light-dark(#FFFFFF, #3A0708)',
  '--color-error': 'light-dark(#B8232C, #FF908C)',
  '--ba-strip': 'light-dark(#8D8473, #8F8878)',
  '--ba-strip-none': 'light-dark(#D9D3C7, #3A362E)',
} as CSSProperties;

const NARROW = '@media (max-width: 1179px)';
const PHONE = '@media (max-width: 640px)';
const HOVER = '@media (hover: hover)';

const s = stylex.create({
  page: {
    height: '100dvh',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontVariantNumeric: 'tabular-nums',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 20,
    rowGap: 10,
    minHeight: 32,
  },
  brand: {display: 'flex', alignItems: 'center', gap: 10, marginInlineEnd: 'auto', minWidth: 0},
  brandName: {fontSize: 16, lineHeight: '20px', whiteSpace: 'nowrap'},
  brandNote: {
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
    display: {default: 'inline', [PHONE]: 'none'},
  },
  progress: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    fontSize: 14,
    lineHeight: '20px',
    order: {default: 0, [PHONE]: 1},
    width: {default: 'auto', [PHONE]: '100%'},
  },
  track: {
    width: {default: 160, [PHONE]: 'auto'},
    flexGrow: {default: 0, [PHONE]: 1},
    height: 6,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--ba-strip-none)',
    overflow: 'hidden',
    display: 'flex',
  },
  trackKeep: (share: number) => ({
    width: \`\${share}%\`,
    backgroundColor: 'var(--color-accent)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),
  trackRemove: (share: number) => ({
    width: \`\${share}%\`,
    backgroundColor: 'var(--ba-remove)',
    transitionProperty: 'width',
    transitionDuration: {default: '200ms', '@media (prefers-reduced-motion: reduce)': '0s'},
  }),

  // ---- plan ----
  plan: {
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlock: {default: 24, [PHONE]: 16},
    maxWidth: 900,
    marginInline: 'auto',
    boxSizing: 'border-box',
  },
  floors: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(4, minmax(0, 1fr))',
      [PHONE]: 'repeat(2, minmax(0, 1fr))',
    },
    gap: 8,
  },
  floor: {
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: 10,
    paddingBlock: 8,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'inherit',
    fontFamily: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
  },
  floorOn: {
    backgroundColor: {
      default: 'var(--color-accent-muted)',
      [HOVER]: {default: 'var(--color-accent-muted)', ':hover': 'var(--color-accent-muted)'},
    },
  },
  floorName: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  floorNote: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  planSvg: {
    display: 'block',
    width: '100%',
    height: 'auto',
    marginBlockStart: {default: 20, [PHONE]: 12},
  },
  room: {
    fill: {
      default: 'var(--ba-room)',
      [HOVER]: {default: 'var(--ba-room)', ':hover': 'var(--ba-room-hover)'},
    },
    cursor: 'pointer',
    outline: 'none',
    stroke: {default: 'transparent', ':focus-visible': 'var(--color-accent)'},
    strokeWidth: {default: 0, ':focus-visible': 6},
  },
  roomOn: {
    fill: {
      default: 'var(--ba-room-on)',
      [HOVER]: {default: 'var(--ba-room-on)', ':hover': 'var(--ba-room-on)'},
    },
  },
  quiet: {pointerEvents: 'none'},
  roomName: {
    fontSize: {default: 15, [PHONE]: 20},
    fontWeight: 600,
    fill: 'var(--color-text-primary)',
    fontFamily: 'inherit',
  },
  roomCount: {
    fontSize: {default: 13, [PHONE]: 18},
    fill: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
  },
  roomDone: {fill: 'var(--color-text-accent)'},

  // ---- people who changed ----
  changed: {
    paddingInline: {default: 32, [PHONE]: 16},
    paddingBlockStart: {default: 0, [NARROW]: 28},
    paddingBlockEnd: 32,
    maxWidth: 900,
    marginInline: 'auto',
    boxSizing: 'border-box',
  },
  changedTitle: {fontSize: 15, lineHeight: '20px', marginBlockEnd: 4},
  changedRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    columnGap: 16,
    alignItems: 'center',
    minHeight: 56,
    boxSizing: 'border-box',
    paddingBlock: 8,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  changedDone: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },

  // ---- badges ----
  badges: {display: 'flex', flexDirection: 'column', minHeight: '100%'},
  badgesTop: {
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlockStart: {default: 20, [NARROW]: 8},
    paddingBlockEnd: 14,
  },
  tools: {display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center'},
  search: {flexGrow: 1, minWidth: 160},
  title: {fontSize: 22, lineHeight: '28px', letterSpacing: '-0.015em', marginBlockStart: 20},
  subtitle: {
    margin: 0,
    marginBlockStart: 2,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  bulk: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    boxSizing: 'border-box',
    paddingInlineStart: {default: 24, [PHONE]: 16},
    paddingInlineEnd: {default: 20, [PHONE]: 12},
    paddingBlock: 6,
    borderBlockWidth: 1,
    borderBlockStyle: 'solid',
    borderBlockColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
    position: 'sticky',
    top: 0,
    zIndex: 1,
    backgroundColor: 'var(--color-background-body)',
  },
  bulkOn: {backgroundColor: 'var(--color-accent-muted)'},
  bulkWord: {marginInlineEnd: 'auto', color: 'var(--color-text-secondary)'},
  list: {margin: 0, padding: 0, listStyle: 'none'},
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '24px 32px minmax(0, 1fr) 82px 164px',
      [PHONE]: '24px minmax(0, 1fr) auto',
    },
    columnGap: 12,
    alignItems: 'center',
    paddingBlock: 11,
    paddingInline: {default: 24, [PHONE]: 16},
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
  },
  rowOn: {backgroundColor: 'var(--color-accent-muted)'},
  wideOnly: {display: {default: 'block', [PHONE]: 'none'}},
  who: {minWidth: 0},
  name: {
    display: 'block',
    fontSize: 14,
    lineHeight: '20px',
    fontWeight: 600,
    overflowWrap: 'anywhere',
  },
  struck: {textDecorationLine: 'line-through', color: 'var(--color-text-secondary)'},
  job: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--color-text-secondary)'},
  alarm: {display: 'block', fontSize: 13, lineHeight: '18px', color: 'var(--ba-remove)'},
  strip: {display: 'block', width: 82, height: 24},
  choice: {
    display: 'grid',
    gridTemplateColumns: {default: '70px 86px', [PHONE]: '58px 76px'},
    columnGap: 6,
    justifyContent: 'end',
  },
  pick: {
    height: {default: 32, [PHONE]: 40},
    paddingInline: 4,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      [HOVER]: {default: 'transparent', ':hover': 'var(--color-overlay-hover)'},
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '20px',
    cursor: 'pointer',
    outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'},
    outlineOffset: 2,
  },
  pickKeep: {
    backgroundColor: {
      default: 'var(--color-accent)',
      [HOVER]: {default: 'var(--color-accent)', ':hover': 'var(--color-accent)'},
    },
    borderColor: 'var(--color-accent)',
    color: 'var(--color-on-accent)',
    fontWeight: 600,
  },
  pickRemove: {
    backgroundColor: {
      default: 'var(--ba-remove)',
      [HOVER]: {default: 'var(--ba-remove)', ':hover': 'var(--ba-remove)'},
    },
    borderColor: 'var(--ba-remove)',
    color: 'var(--ba-on-remove)',
    fontWeight: 600,
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    paddingInline: {default: 24, [PHONE]: 16},
    paddingBlock: 14,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  empty: {paddingBlock: 56, paddingInline: 24},

  // ---- finish ----
  finishHead: {marginInline: 'calc(-1 * var(--spacing-4))', marginBlockStart: -8},
  finish: {paddingBlockStart: 4},
  finishWord: {
    margin: 0,
    fontSize: 14,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  finishRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 16,
    paddingBlock: 9,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--color-border)',
    fontSize: 14,
    lineHeight: '20px',
  },
  finishList: {
    margin: 0,
    marginBlockStart: 12,
    padding: 0,
    listStyle: 'none',
    maxHeight: '44vh',
    overflowY: 'auto',
  },
  finishSoft: {color: 'var(--color-text-secondary)', textAlign: 'end'},
  finishActions: {display: 'flex', justifyContent: 'flex-end', gap: 8, marginBlockStart: 20},
});

// ============= PIECES =============

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" style={{flexShrink: 0}}>
      <rect width="28" height="28" rx="8" fill="var(--color-accent)" />
      <path
        d="M8 22V7.500a1.500 1.500 0 0 1 1.500-1.500h9A1.500 1.500 0 0 1 20 7.500V22"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M12 9.500 18 8v15l-6-1.800z" fill="var(--color-on-accent)" />
      <circle cx="15.800" cy="15.500" r="1.100" fill="var(--color-accent)" />
    </svg>
  );
}

/** A floor seen from the corner of the ceiling, built from the plan's own outlines. */
function Slab({floor, zoneId}: {floor: Floor; zoneId: string | null}) {
  return (
    <svg width="64" height="40" viewBox="0 0 64 40" aria-hidden="true">
      <g transform="matrix(0.056 0.028 -0.074 0.037 31 4)">
        <path
          d="M20 20H580V380H20Z"
          transform="translate(74 74)"
          fill="var(--ba-core)"
          stroke="var(--ba-core)"
          strokeWidth="14"
        />
        {floor.zones.map(zone => (
          <path
            key={zone.id}
            d={zone.shape}
            fill={zone.id === zoneId ? 'var(--color-accent)' : 'var(--ba-room)'}
            stroke="var(--ba-wall)"
            strokeWidth="16"
            strokeLinejoin="round"
          />
        ))}
        <path
          d="M240 150h100v100h-100z"
          fill="var(--ba-core)"
          stroke="var(--ba-wall)"
          strokeWidth="16"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function openCount(zoneId: string, decisions: Decisions): number {
  return ALL.filter(grant => grant.zone.id === zoneId && !decisions[grant.id]).length;
}

interface PlanProps {
  floor: Floor;
  zoneId: string | null;
  decisions: Decisions;
  onZone: (zoneId: string) => void;
}

function Plan({floor, zoneId, decisions, onZone}: PlanProps) {
  return (
    <svg
      viewBox="17 17 566 366"
      role="group"
      aria-label={\`Plan of \${floor.name}\`}
      {...stylex.props(s.planSvg)}>
      {floor.zones.map(zone => {
        const open = openCount(zone.id, decisions);
        return (
          <path
            key={zone.id}
            d={zone.shape}
            role="button"
            tabIndex={0}
            aria-pressed={zone.id === zoneId}
            aria-label={\`\${zone.name}, \${open === 0 ? 'done' : \`\${open} to decide\`}\`}
            onClick={() => onZone(zone.id)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onZone(zone.id);
              }
            }}
            {...stylex.props(s.room, zone.id === zoneId && s.roomOn)}
          />
        );
      })}
      <g {...stylex.props(s.quiet)}>
        {floor.zones.map(zone => (
          <path
            key={zone.id}
            d={zone.inside}
            fill="none"
            stroke={zone.id === zoneId ? 'var(--color-accent)' : 'var(--ba-inside)'}
            strokeOpacity={zone.id === zoneId ? 0.35 : 1}
            strokeWidth="1.500"
          />
        ))}
        {floor.zones.map(zone => (
          <path
            key={zone.id}
            d={zone.shape}
            fill="none"
            stroke="var(--ba-wall)"
            strokeWidth="2.500"
            strokeLinejoin="round"
          />
        ))}
        <path
          d="M20 20H580V380H20Z"
          fill="none"
          stroke="var(--ba-wall)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M240 150h100v100h-100z"
          fill="var(--ba-core)"
          stroke="var(--ba-wall)"
          strokeWidth="3"
        />
        <path
          d="M252 162h36v36h-36zM292 162h36v36h-36zM252 162l36 36M288 162l-36 36M292 162l36 36M328 162l-36 36"
          fill="none"
          stroke="var(--ba-wall)"
          strokeOpacity="0.45"
          strokeWidth="1.250"
        />
        <path
          d="M252 210h76M252 218h76M252 226h76M252 234h76"
          stroke="var(--ba-wall)"
          strokeOpacity="0.45"
          strokeWidth="1.250"
        />
        {floor.zones.map(({id, door: [x1, y1, x2, y2]}) => {
          const isUpright = x1 === x2;
          return (
            <g key={id}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={id === zoneId ? 'var(--ba-room-on)' : 'var(--ba-room)'}
                strokeWidth="5"
              />
              <circle
                cx={isUpright ? x1 + (x1 === 240 || x1 === 580 ? -11 : 11) : x2 + 9}
                cy={isUpright ? y1 - 7 : y1 + 11}
                r="4"
                fill="var(--color-accent)"
              />
            </g>
          );
        })}
        {floor.zones.map(zone => {
          const [x, y] = zone.label;
          const open = openCount(zone.id, decisions);
          return (
            <g key={zone.id} textAnchor="middle">
              <text x={x} y={y - 2} {...stylex.props(s.roomName)}>
                {zone.name}
              </text>
              <text x={x} y={y + 18} {...stylex.props(s.roomCount, open === 0 && s.roomDone)}>
                {open === 0 ? '✓ Done' : \`\${open} to decide\`}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function UseStrip({grant}: {grant: Grant}) {
  const weeks = weeksOf(grant);
  return (
    <svg
      viewBox="0 0 82 24"
      role="img"
      aria-label={\`Weekly use, last 13 weeks: \${weeks.filter(Boolean).length} weeks with a visit\`}
      {...stylex.props(s.strip)}>
      {weeks.map((count, week) => (
        <rect
          key={week}
          x={week * 6.4}
          y={count === 0 ? 21 : 23 - count * 4.4}
          width="4"
          height={count === 0 ? 2 : count * 4.4}
          rx="1"
          fill={count === 0 ? 'var(--ba-strip-none)' : 'var(--ba-strip)'}
        />
      ))}
    </svg>
  );
}

interface BadgeRowProps {
  grant: Grant;
  decision: Decision | undefined;
  isSelected: boolean;
  isLocked: boolean;
  showsRoom: boolean;
  onSelect: (isSelected: boolean) => void;
  onDecide: (decision: Decision | undefined) => void;
}

function BadgeRow({
  grant,
  decision,
  isSelected,
  isLocked,
  showsRoom,
  onSelect,
  onDecide,
}: BadgeRowProps) {
  const {person} = grant;
  return (
    <li {...stylex.props(s.row, isSelected && s.rowOn)}>
      <CheckboxInput
        label={\`Select \${person.name}\`}
        isLabelHidden
        size="sm"
        value={isSelected}
        isDisabled={isLocked}
        onChange={onSelect}
      />
      <span {...stylex.props(s.wideOnly)}>
        <Avatar name={person.name} size={32} />
      </span>
      <span {...stylex.props(s.who)}>
        <span {...stylex.props(s.name, decision === 'remove' && s.struck)}>{person.name}</span>
        <span {...stylex.props(s.job)}>
          {showsRoom ? \`\${grant.zone.name}, floor \${grant.zone.floor.short}\` : person.job}
        </span>
        {person.change && <span {...stylex.props(s.alarm)}>{person.change}</span>}
        <span {...stylex.props(isUnused(grant) ? s.alarm : s.job)}>{lastUsed(grant.days)}</span>
      </span>
      <span {...stylex.props(s.wideOnly)}>
        <UseStrip grant={grant} />
      </span>
      <span role="group" aria-label={\`Decision for \${person.name}\`} {...stylex.props(s.choice)}>
        <button
          type="button"
          disabled={isLocked}
          aria-pressed={decision === 'keep'}
          onClick={() => onDecide(decision === 'keep' ? undefined : 'keep')}
          {...stylex.props(s.pick, decision === 'keep' && s.pickKeep)}>
          Keep
        </button>
        <button
          type="button"
          disabled={isLocked}
          aria-pressed={decision === 'remove'}
          onClick={() => onDecide(decision === 'remove' ? undefined : 'remove')}
          {...stylex.props(s.pick, decision === 'remove' && s.pickRemove)}>
          Remove
        </button>
      </span>
    </li>
  );
}

// ============= PAGE =============

type View = 'room' | 'unused' | 'removing';

export default function BuildingAccessReview() {
  const isNarrow = useMediaQuery(NARROW.replace('@media ', ''));
  const isPhone = useMediaQuery(PHONE.replace('@media ', ''));
  const [decisions, setDecisions] = useState<Decisions>(START);
  const [zoneId, setZoneId] = useState('server');
  const [floorId, setFloorId] = useState('f3');
  const [view, setView] = useState<View>('room');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [undo, setUndo] = useState<{word: string; before: Decisions} | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const floor = FLOORS.find(item => item.id === floorId)!;
  const zone = ZONES.find(item => item.id === zoneId)!;
  const removing = ALL.filter(grant => decisions[grant.id] === 'remove');
  const kept = ALL.filter(grant => decisions[grant.id] === 'keep');
  const open = ALL.length - removing.length - kept.length;

  const needle = query.trim().toLowerCase();
  const base = needle
    ? ALL.filter(grant =>
        \`\${grant.person.name} \${grant.person.job} \${grant.zone.name}\`
          .toLowerCase()
          .includes(needle),
      )
    : view === 'room'
      ? ALL.filter(grant => grant.zone.id === zoneId)
      : view === 'unused'
        ? ALL.filter(isUnused)
        : removing;
  const rows = [...base].sort((a, b) => b.days - a.days);
  const unusedOpen = rows.filter(grant => isUnused(grant) && !decisions[grant.id]);
  const picked = rows.filter(grant => selected.includes(grant.id));

  const showZone = (next: string) => {
    setZoneId(next);
    setFloorId(ZONES.find(item => item.id === next)!.floor.id);
    setView('room');
    setQuery('');
    setSelected([]);
    setUndo(null);
  };
  const decideAll = (decision: Decision) => {
    setUndo({
      word: \`\${plural(picked.length, 'badge')} \${decision === 'keep' ? 'kept' : 'marked for removal'}.\`,
      before: decisions,
    });
    setDecisions(all => ({
      ...all,
      ...Object.fromEntries(picked.map(grant => [grant.id, decision])),
    }));
    setSelected([]);
  };
  const showNext = () => {
    const next = ZONES.find(item => openCount(item.id, decisions) > 0);
    if (next) showZone(next.id);
    setIsFinishing(false);
  };

  const unusedHere = rows.filter(isUnused).length;
  const title = needle
    ? \`\${plural(rows.length, 'badge')} for “\${query.trim()}”\`
    : view === 'room'
      ? zone.name
      : view === 'unused'
        ? 'Unused for 90 days'
        : 'To be removed';
  const subtitle = needle
    ? 'Searches people, jobs and rooms on every floor.'
    : view === 'room'
      ? \`\${plural(rows.length, 'badge opens', 'badges open')} this door. \${unusedHere === 0 ? 'All were used in the last 90 days.' : \`\${unusedHere} \${unusedHere === 1 ? 'hasn’t' : 'haven’t'} been used in 90 days.\`}\`
      : view === 'unused'
        ? \`\${plural(rows.length, 'badge')} on four floors \${rows.length === 1 ? 'hasn’t' : 'haven’t'} opened the door since July 7.\`
        : 'These stop working at 6:00 PM on the day you finish.';

  const badges = (
    <section aria-label="Badges" {...stylex.props(s.badges)}>
      <div {...stylex.props(s.badgesTop)}>
        <div {...stylex.props(s.tools)}>
          <SegmentedControl
            label="Show badges"
            value={needle ? '' : view}
            onChange={value => {
              setView(value as View);
              setQuery('');
              setSelected([]);
              setUndo(null);
            }}>
            <SegmentedControlItem value="room" label="Room" />
            <SegmentedControlItem value="unused" label={\`Unused \${ALL.filter(isUnused).length}\`} />
            <SegmentedControlItem
              value="removing"
              label={\`\${isPhone ? 'Remove' : 'To remove'} \${removing.length}\`}
            />
          </SegmentedControl>
          <div {...stylex.props(s.search)}>
            <TextInput
              label="Find a person"
              isLabelHidden
              placeholder="Find a person"
              startIcon={SearchIcon}
              value={query}
              onChange={value => {
                setQuery(value);
                setSelected([]);
              }}
              hasClear
            />
          </div>
        </div>
        <Heading level={2} xstyle={s.title}>
          {title}
        </Heading>
        <p {...stylex.props(s.subtitle)}>{subtitle}</p>
      </div>

      {rows.length > 0 && !isSent && (
        <div {...stylex.props(s.bulk, picked.length > 0 && s.bulkOn)}>
          {picked.length > 0 ? (
            <>
              <span {...stylex.props(s.bulkWord)}>{picked.length} selected</span>
              <Button
                label="Keep"
                size="sm"
                variant="secondary"
                icon={<Icon icon={CheckIcon} size="sm" />}
                onClick={() => decideAll('keep')}
              />
              <Button
                label="Remove"
                size="sm"
                variant="destructive"
                icon={<Icon icon={XIcon} size="sm" />}
                onClick={() => decideAll('remove')}
              />
              <Button label="Clear" size="sm" variant="ghost" onClick={() => setSelected([])} />
            </>
          ) : (
            <>
              <span aria-live="polite" {...stylex.props(s.bulkWord)}>
                {undo
                  ? undo.word
                  : \`\${rows.filter(grant => !decisions[grant.id]).length} to decide\`}
              </span>
              {undo && (
                <Button
                  label="Undo"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDecisions(undo.before);
                    setUndo(null);
                  }}
                />
              )}
              {unusedOpen.length > 0 && (
                <Button
                  label={\`Select \${unusedOpen.length} unused\`}
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelected(unusedOpen.map(grant => grant.id))}
                />
              )}
            </>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div {...stylex.props(s.empty)}>
          <EmptyState
            title={needle ? 'Nobody by that name' : 'Nothing to remove yet'}
            description={
              needle
                ? 'Check the spelling, or search for a room.'
                : 'Badges you mark for removal are listed here.'
            }
            actions={
              needle ? (
                <Button label="Clear search" variant="secondary" onClick={() => setQuery('')} />
              ) : (
                <Button
                  label="See unused badges"
                  variant="secondary"
                  onClick={() => setView('unused')}
                />
              )
            }
          />
        </div>
      ) : (
        <>
          <ul {...stylex.props(s.list)}>
            {rows.map(grant => (
              <BadgeRow
                key={grant.id}
                grant={grant}
                decision={decisions[grant.id]}
                isSelected={selected.includes(grant.id)}
                isLocked={isSent}
                showsRoom={view !== 'room' || needle !== ''}
                onSelect={isOn =>
                  setSelected(ids =>
                    isOn ? [...ids, grant.id] : ids.filter(id => id !== grant.id),
                  )
                }
                onDecide={decision => {
                  setDecisions(all => ({...all, [grant.id]: decision}));
                  setUndo(null);
                }}
              />
            ))}
          </ul>
          {!isPhone && (
            <div {...stylex.props(s.legend)}>
              Bars show how often the door was opened each week since July.
            </div>
          )}
        </>
      )}
    </section>
  );

  const plan = (
    <section aria-label="Floor plan" {...stylex.props(s.plan)}>
      <div {...stylex.props(s.floors)}>
        {FLOORS.map(item => {
          const left = item.zones.reduce((sum, each) => sum + openCount(each.id, decisions), 0);
          const isOn = item.id === floorId;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => {
                if (!isOn)
                  showZone(
                    (item.zones.find(each => openCount(each.id, decisions) > 0) ?? item.zones[0])
                      .id,
                  );
              }}
              {...stylex.props(s.floor, isOn && s.floorOn)}>
              <Slab floor={item} zoneId={isOn && view === 'room' && !needle ? zoneId : null} />
              <span>
                <span {...stylex.props(s.floorName)}>{item.name}</span>
                <span {...stylex.props(s.floorNote)}>{left === 0 ? 'Done' : \`\${left} left\`}</span>
              </span>
            </button>
          );
        })}
      </div>
      <Plan
        floor={floor}
        zoneId={view === 'room' && !needle ? zoneId : null}
        decisions={decisions}
        onZone={showZone}
      />
    </section>
  );

  const changed = (
    <section aria-label="People who left or moved" {...stylex.props(s.changed)}>
      <Heading level={2} xstyle={s.changedTitle}>
        People who left or moved
      </Heading>
      <ul {...stylex.props(s.list)}>
        {CHANGED.map(({person, grants}) => {
          const left = grants.filter(grant => decisions[grant.id] !== 'remove');
          return (
            <li key={person.name} {...stylex.props(s.changedRow)}>
              <span {...stylex.props(s.who)}>
                <span {...stylex.props(s.name)}>{person.name}</span>
                <span {...stylex.props(s.job)}>
                  {person.change}, still opens {plural(grants.length, 'door')}
                </span>
              </span>
              {isSent || left.length === 0 ? (
                <span {...stylex.props(s.changedDone)}>
                  {left.length === 0 ? \`\${grants.length} to be removed\` : 'Kept'}
                  {!isSent && (
                    <Button
                      label="Undo"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setDecisions(all => ({
                          ...all,
                          ...Object.fromEntries(grants.map(grant => [grant.id, undefined])),
                        }))
                      }
                    />
                  )}
                </span>
              ) : (
                <Button
                  label={left.length === 1 ? 'Remove badge' : \`Remove \${left.length} badges\`}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setDecisions(all => ({
                      ...all,
                      ...Object.fromEntries(left.map(grant => [grant.id, 'remove'])),
                    }))
                  }
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div {...stylex.props(s.page)} style={PALETTE}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider>
            <div {...stylex.props(s.header)}>
              <div {...stylex.props(s.brand)}>
                <Mark />
                <Heading level={1} xstyle={s.brandName}>
                  Badge review
                </Heading>
                <span {...stylex.props(s.brandNote)}>14 Harbor Street, July to September</span>
              </div>
              <div {...stylex.props(s.progress)}>
                <span>
                  {isSent
                    ? 'Finished today'
                    : open === 0
                      ? 'All decided'
                      : \`\${open} of \${ALL.length} left\`}
                </span>
                <span aria-hidden="true" {...stylex.props(s.track)}>
                  <span {...stylex.props(s.trackKeep((kept.length / ALL.length) * 100))} />
                  <span {...stylex.props(s.trackRemove((removing.length / ALL.length) * 100))} />
                </span>
              </div>
              {isSent ? (
                <Button label="Reopen" variant="secondary" onClick={() => setIsSent(false)} />
              ) : (
                <Button
                  label="Finish review"
                  variant="primary"
                  onClick={() => setIsFinishing(true)}
                />
              )}
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main" label="Building">
            {plan}
            {isNarrow && badges}
            {changed}
          </LayoutContent>
        }
        end={
          isNarrow ? undefined : (
            <LayoutPanel hasDivider width={620} padding={0} label="Badges">
              {badges}
            </LayoutPanel>
          )
        }
      />
      <Dialog isOpen={isFinishing} onOpenChange={setIsFinishing} width={480}>
        <DialogHeader
          title={open > 0 ? \`\${plural(open, 'badge')} still to decide\` : 'Finish the review?'}
          onOpenChange={setIsFinishing}
          xstyle={s.finishHead}
        />
        <div {...stylex.props(s.finish)}>
          <p {...stylex.props(s.finishWord)}>
            {open > 0
              ? 'Every badge needs an answer before the review can be finished.'
              : removing.length === 0
                ? 'All badges stay as they are.'
                : \`\${plural(removing.length, 'badge')} will stop working at 6:00 PM today. \${kept.length} stay as they are.\`}
          </p>
          {removing.length > 0 && (
            <ul {...stylex.props(s.finishList)}>
              {removing.map(grant => (
                <li key={grant.id} {...stylex.props(s.finishRow)}>
                  <span>{grant.person.name}</span>
                  <span {...stylex.props(s.finishSoft)}>{grant.zone.name}</span>
                </li>
              ))}
            </ul>
          )}
          <div {...stylex.props(s.finishActions)}>
            <Button label="Cancel" variant="ghost" onClick={() => setIsFinishing(false)} />
            {open > 0 ? (
              <Button label="Go to the next one" variant="primary" onClick={showNext} />
            ) : (
              <Button
                label="Finish review"
                variant="primary"
                onClick={() => {
                  setIsSent(true);
                  setIsFinishing(false);
                  setSelected([]);
                }}
              />
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
`;export{e as default};